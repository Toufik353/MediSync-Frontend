import { expect, test } from '@playwright/test'
import { signInAs, watchErrors } from './helpers'

test('doctor runs a consultation, writes a prescription and sends it as a PDF', async ({ page }) => {
  const errors = watchErrors(page)
  await signInAs(page, 'Doctor')
  await page
    .getByRole('button', { name: /Start consultation/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/clinic\/consult\//)

  await page.getByLabel('Weight').fill('70')
  await page.getByLabel('Height').fill('170')
  await expect(page.getByText('24.2')).toBeVisible() // BMI is calculated
  await page
    .getByLabel(/Diagnosis/)
    .first()
    .fill('Viral fever')

  await page.getByPlaceholder(/Add medicine/).fill('Paracetamol')
  await page.keyboard.press('Enter')
  await page.getByPlaceholder('1-0-1 / BD').first().fill('TDS')

  await page.getByRole('button', { name: /Finish consultation/ }).click()
  await page.getByRole('button', { name: /Finalise and send/ }).click()
  await expect(page.getByRole('dialog', { name: 'Prescription' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled({ timeout: 20_000 })
  const src = await page.locator('iframe[title="Prescription PDF"]').getAttribute('src')
  const head = await page.evaluate(async (u) => (await (await fetch(u!)).blob()).slice(0, 5).text(), src)
  expect(head).toBe('%PDF-')
  await expect(page.getByText('delivered').first()).toBeVisible()
  expect(errors).toEqual([])
})
