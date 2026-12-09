import { expect, type Page } from '@playwright/test'

/** Demo 2FA code (shown on screen in demo mode). */
export const DEMO_2FA = '123456'

/** Sign in with one of the login page's one-click demo buttons, handling 2FA setup or the 2FA prompt. */
export async function signInAs(
  page: Page,
  role: 'Reception' | 'Doctor' | 'Admin' | 'Super admin',
  next?: string,
) {
  await page.goto(next ? `/auth/login?next=${encodeURIComponent(next)}` : '/auth/login')
  await page.getByRole('button', { name: role, exact: true }).click()
  await page.waitForURL(/\/auth\/2fa|\/clinic|\/admin|\/dev/)
  if (page.url().includes('/auth/2fa/setup')) {
    await page.getByLabel('6-digit code').fill(DEMO_2FA)
    await page.getByRole('button', { name: 'Verify and turn on' }).click()
    await page.getByText('I have saved these codes').click()
    await page.getByRole('button', { name: 'Continue' }).click()
  } else if (page.url().includes('/auth/2fa')) {
    await page.getByLabel('6-digit code').fill(DEMO_2FA)
    await page
      .getByRole('button', { name: /Verify|Sign in|Continue/ })
      .first()
      .click()
  }
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'))
}

/**
 * Latest one-time code sent to a phone, read straight from the mock database
 * (the same data the admin-only Message Inbox shows).
 */
export async function latestOtp(page: Page, phoneDigits: string) {
  let otp: string | undefined
  await expect
    .poll(async () => {
      otp = await page.evaluate((digits) => {
        const db = JSON.parse(localStorage.getItem('medisync-mock-db') ?? '{"notifications":[]}')
        const n = (db.notifications as { recipient: string; otp?: string }[]).find(
          (x) => x.otp && x.recipient.replace(/\D/g, '').endsWith(digits),
        )
        return n?.otp
      }, phoneDigits)
      return otp
    })
    .toBeTruthy()
  return otp!
}

/** Patient OTP sign-in on /me. */
export async function patientSignIn(page: Page, phoneDigits: string) {
  await page.goto('/me')
  await page.getByLabel('Mobile number').fill(phoneDigits)
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('6-digit code').fill(await latestOtp(page, phoneDigits))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('button', { name: 'Sign out' }).waitFor()
}

/** Fail the test on any uncaught page error or a request to an /api route the mock doesn't answer. */
export function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && m.text().includes('[mock api]') && errors.push(m.text()))
  page.on('response', (r) => {
    if (r.url().includes('/api/') && (r.status() === 404 || r.status() >= 500))
      errors.push(`${r.status()} ${r.url()}`)
  })
  return errors
}
