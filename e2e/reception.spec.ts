import { expect, test } from '@playwright/test'
import { signInAs, watchErrors } from './helpers'

test('reception registers a walk-in, issues a token and checks in a booked patient', async ({ page }) => {
  const errors = watchErrors(page)
  await signInAs(page, 'Reception')
  await page.goto('/clinic/reception')

  await page.getByRole('button', { name: 'Walk-in' }).click()
  await page.getByLabel('Mobile number').fill('9900011122')
  await page.getByRole('button', { name: 'Find' }).click()
  await page.getByText('New patient', { exact: true }).click()
  await page.getByLabel('Full name').fill('Walkin Testperson')
  await page.getByLabel('Age (years)').fill('41')
  const doctor = page.getByLabel('Doctor', { exact: true })
  if ((await doctor.inputValue()) === '') await doctor.selectOption({ index: 1 })
  await page.getByRole('button', { name: 'Check in and issue token' }).click()
  await expect(page.getByRole('dialog', { name: 'Token issued' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('region', { name: 'Waiting' })).toContainText('Walkin Testperson')

  const card = page
    .getByRole('region', { name: 'Upcoming' })
    .getByRole('group')
    .filter({ has: page.getByRole('button', { name: 'Check in' }) })
    .first()
  const name = (await card.getAttribute('aria-label'))!
  await card.getByRole('button', { name: 'Check in' }).click()
  await expect(page.getByRole('region', { name: 'Waiting' }).getByRole('group', { name })).toBeVisible()
  expect(errors).toEqual([])
})
