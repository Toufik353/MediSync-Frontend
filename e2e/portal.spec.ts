import { expect, test } from '@playwright/test'
import { patientSignIn, watchErrors } from './helpers'

test('patient signs in with OTP and sees appointments, prescriptions and family', async ({ page }) => {
  const errors = watchErrors(page)
  await patientSignIn(page, '9800000001')
  await expect(
    page.getByRole('heading', { name: 'Upcoming' }).or(page.getByText('Upcoming').first()),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /Aarav/ })).toBeVisible() // family switcher

  await page.getByRole('tab', { name: 'Prescriptions' }).click()
  await page.getByRole('button', { name: 'View' }).first().click()
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled({ timeout: 20_000 })
  await page.keyboard.press('Escape')

  await page.getByRole('tab', { name: 'Reports' }).click()
  await page.getByRole('tab', { name: 'Privacy' }).click()
  await expect(page.getByText(/export|download my data/i).first()).toBeVisible()
  expect(errors).toEqual([])
})
