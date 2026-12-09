import { expect, test } from '@playwright/test'
import { signInAs, watchErrors } from './helpers'

test('calendar shows one column per doctor and reschedules an appointment', async ({ page }) => {
  const errors = watchErrors(page)
  await signInAs(page, 'Reception')
  await page.goto('/clinic/calendar')
  await page.getByRole('tab', { name: 'By doctor' }).click()
  await expect(page.getByRole('list', { name: "Dr. Ananya Rao's appointments" })).toBeVisible()
  await expect(page.getByRole('list', { name: "Dr. Vikram Mehta's appointments" })).toBeVisible()

  // Open a future booked appointment and move it to another free slot.
  const appt = page.locator('[role=listitem][aria-label*="Booked"]').last()
  await appt.click()
  await page.getByRole('button', { name: 'Reschedule' }).click()
  const dialog = page.getByRole('dialog', { name: 'Reschedule appointment' })
  await dialog
    .getByRole('radiogroup', { name: 'Available time slots' })
    .locator('button:not([disabled])')
    .first()
    .click()
  await dialog.getByRole('button', { name: 'Move appointment' }).click()
  await expect(page.getByText(/Moved to/)).toBeVisible()
  expect(errors).toEqual([])
})
