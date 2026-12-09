import { expect, test } from '@playwright/test'
import { latestOtp, watchErrors } from './helpers'

test('patient books online, verifies the phone and pays in test mode', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/c/sunrise')
  await page.getByRole('button', { name: /Dr\. Ananya Rao/ }).click()
  await page.getByRole('radio', { name: /At the clinic/ }).click()

  // Pick the first day (after today) that still has a free slot.
  const days = page.getByRole('radiogroup', { name: 'Date' }).getByRole('radio')
  let picked = false
  for (let i = 1; i < (await days.count()) && !picked; i++) {
    await days.nth(i).click()
    const free = page
      .getByRole('radiogroup', { name: 'Available time slots' })
      .locator('button:not([disabled])')
    await free
      .first()
      .waitFor({ timeout: 3000 })
      .catch(() => {})
    if (await free.count()) {
      await free.first().click()
      picked = true
    }
  }
  expect(picked).toBe(true)

  await page.getByLabel('Mobile number').fill('9811122233')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('6-digit code').fill(await latestOtp(page, '9811122233'))
  await page.getByRole('button', { name: 'Verify' }).click()

  await page.getByLabel('Patient’s full name').fill('Riya Kapoor')
  await page.getByLabel('Date of birth').fill('1994-05-12')
  await page.getByRole('button', { name: /Continue to pay/ }).click()
  await page.getByRole('button', { name: /^Pay / }).click()

  await expect(page.getByText('Appointment confirmed')).toBeVisible()
  await expect(page.getByRole('button', { name: /calendar/i }).first()).toBeVisible()
  expect(errors).toEqual([])
})
