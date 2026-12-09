import { expect, test } from '@playwright/test'
import { DEMO_2FA, watchErrors } from './helpers'

test('clinic signs up, sets up 2FA and finishes the six onboarding steps', async ({ page }) => {
  const errors = watchErrors(page)
  const n = Date.now().toString().slice(-6)
  await page.goto('/')
  await page
    .getByRole('button', { name: /Start.*free trial/ })
    .first()
    .click()
  await page.getByLabel('Clinic name').fill(`Lakeview Clinic ${n}`)
  await page.getByLabel('Your name').fill('Asha Menon')
  await page.getByLabel('City').fill('Kochi')
  await page.getByLabel('Work email').fill(`owner${n}@lakeview.test`)
  await page.getByLabel('Mobile').fill(`97${n}11`)
  const pw = `Lake${n}view1`
  await page.getByLabel('Password', { exact: true }).fill(pw)
  await page.getByLabel('Confirm password').fill(pw)
  await page.getByRole('button', { name: 'Create clinic' }).click()

  await page.getByLabel('6-digit code').fill(DEMO_2FA)
  await page.getByRole('button', { name: 'Verify and turn on' }).click()
  await page.getByText('I have saved these codes').click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/\/clinic\/onboarding/)

  // 1. Clinic details
  await page.getByLabel('Phone').fill('9847000011')
  await page.getByLabel('Email').fill(`desk${n}@lakeview.test`)
  await page.getByLabel('Address').fill('MG Road, Ernakulam')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  // 2. Logo and letterhead
  await expect(page.getByRole('heading', { name: 'Logo and letterhead' })).toBeVisible()
  await page.getByLabel(/Letterhead line/).fill('Mon–Sat 9 am – 6 pm')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  // 3. Doctors
  await expect(page.getByRole('heading', { name: 'Doctors' })).toBeVisible()
  await page.getByLabel('Full name').fill('Dr. Asha Menon')
  await page.getByLabel('Specialty').fill('Family Medicine')
  await page.getByLabel('Qualification').fill('MBBS, DNB')
  await page.getByLabel('Medical council reg. no.').fill('TCMC 55120')
  await page.getByLabel('Clinic fee (₹)').fill('500')
  await page.getByLabel('Video fee (₹)').fill('400')
  await page.getByLabel('Email (for invite)').fill(`asha${n}@lakeview.test`)
  await page.getByRole('button', { name: 'Add doctor' }).click()
  await expect(page.getByText('Added', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  // 4. Weekly schedules
  await expect(page.getByRole('heading', { name: 'Weekly schedules' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  // 5. Invite receptionist
  await expect(page.getByRole('heading', { name: 'Invite your receptionist' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  // 6. Booking link and QR
  await expect(page.getByRole('heading', { name: /ready to take bookings/ })).toBeVisible()
  await expect(page.getByLabel('Booking link')).toHaveValue(/\/c\//)
  await page.getByRole('button', { name: 'Finish setup' }).click()
  await expect(page).toHaveURL(/\/clinic$/)
  await expect(page.getByText('Clinic is live')).toBeVisible()
  expect(errors).toEqual([])
})
