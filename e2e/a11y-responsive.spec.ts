import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { patientSignIn, signInAs } from './helpers'

/** FE-035: every key screen at 360 / 768 / 1280 / 1440 px — no sideways scrolling, no serious axe issues. */
const WIDTHS = [360, 768, 1280, 1440]

const PUBLIC = ['/', '/c/sunrise', '/auth/login', '/me']
const CLINIC = [
  '/clinic',
  '/clinic/reception',
  '/clinic/calendar',
  '/clinic/patients',
  '/clinic/schedule',
  '/clinic/payments',
  '/clinic/staff',
  '/clinic/settings',
  '/clinic/reports',
  '/clinic/billing',
]

async function check(page: Page, path: string, width: number) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' }) // check settled colours, not mid-fade
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(400)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect.soft(overflow, `${path} @${width}px scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(1)
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .exclude('.fc')
    .analyze()
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect
    .soft(
      serious.map((v) => `${v.id}: ${v.nodes.length}x ${v.nodes[0]?.target.join(' ')}`),
      `${path} @${width}px`,
    )
    .toEqual([])
}

// Ten pages with a full axe scan each, so allow more time than a single flow.
test.describe.configure({ timeout: 150_000 })

for (const width of WIDTHS) {
  test(`public pages @${width}px`, async ({ page }) => {
    for (const p of PUBLIC) await check(page, p, width)
  })
  test(`clinic pages @${width}px`, async ({ page }) => {
    await signInAs(page, 'Admin')
    for (const p of CLINIC) await check(page, p, width)
  })
  test(`patient portal @${width}px`, async ({ page }) => {
    await patientSignIn(page, '9800000001')
    await check(page, '/me', width)
  })
}
