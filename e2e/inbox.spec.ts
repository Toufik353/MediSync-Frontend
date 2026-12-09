import { expect, test } from '@playwright/test'
import { signInAs } from './helpers'

test('message inbox is admin-only', async ({ page }) => {
  await page.goto('/dev/inbox')
  await expect(page.getByRole('heading', { name: 'Message inbox is for admins' })).toBeVisible()

  await signInAs(page, 'Reception')
  await page.goto('/dev/inbox')
  await expect(page.getByText('Your account can’t open the inbox')).toBeVisible()
})

test('admin opens the inbox from the sign-in link', async ({ page }) => {
  await page.goto('/dev/inbox')
  await page.getByRole('link', { name: 'Sign in as admin' }).click()
  await signInAs(page, 'Admin', '/dev/inbox')
  await expect(page).toHaveURL(/\/dev\/inbox/)
  await expect(page.getByRole('heading', { name: 'Message inbox' })).toBeVisible()
})
