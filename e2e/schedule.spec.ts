import { expect, test } from '@playwright/test'
import { signInAs, watchErrors } from './helpers'

test('admin edits weekly hours with a template, a day off and a clash check, then adds leave', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await signInAs(page, 'Admin')
  await page.goto('/clinic/schedule/doc_hegde')
  await expect(page.getByRole('tab', { name: /Dr\. Divya Hegde/ })).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('button', { name: 'Templates' }).click()
  await page.getByRole('menuitem', { name: /Mornings only/ }).click()
  await page.getByRole('button', { name: 'Use template' }).click()
  await expect(page.getByText('Hours a week').locator('..')).toContainText('24 h')

  await page.getByRole('switch', { name: 'Saturday working' }).click()
  await expect(page.getByText('Hours a week').locator('..')).toContainText('20 h')

  // A clash blocks saving until it is fixed.
  await page.getByRole('button', { name: 'Add a session on Monday' }).click()
  await page.getByLabel('Monday session 2 start').selectOption('12:00')
  await expect(page.getByText('Overlaps the session before')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save schedule' })).toBeDisabled()
  await page.getByRole('button', { name: 'Remove Monday session 2' }).click()

  await page.getByRole('button', { name: 'Save schedule' }).click()
  await expect(page.getByText('All changes saved')).toBeVisible()

  await page.getByRole('button', { name: 'Add leave' }).click()
  await page.getByRole('button', { name: 'Tomorrow' }).click()
  await page.getByLabel('Reason (optional, only staff see this)').fill('Family wedding')
  await page.getByRole('button', { name: 'Check affected appointments' }).click()
  await page.getByRole('button', { name: 'Save leave' }).click()
  await expect(page.getByText('Family wedding')).toBeVisible()
  await expect(page.getByText('Tomorrow', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})
