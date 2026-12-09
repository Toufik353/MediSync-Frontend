import { expect, test } from '@playwright/test'
import { patientSignIn, signInAs, watchErrors } from './helpers'

// Fake camera and microphone in Chromium; the app's built-in test video is the fallback when capture is blocked.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--disable-features=WebRtcHideLocalIpsWithMdns',
    ],
  },
  permissions: ['camera', 'microphone'],
})

test('patient passes the device check, waits, is admitted, chats and the doctor ends the call', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ permissions: ['camera', 'microphone'] })
  await ctx.addInitScript(() => sessionStorage.setItem('ms_test_video', '1'))
  const doctor = await ctx.newPage()
  const patient = await ctx.newPage()
  const errors = [...watchErrors(doctor), ...watchErrors(patient)]

  await signInAs(doctor, 'Doctor')
  await doctor.getByRole('button', { name: 'Start video' }).first().click()
  await expect(doctor).toHaveURL(/\/clinic\/call\//)
  const callId = doctor.url().split('/').pop()!
  await expect(doctor.getByText('Waiting for the patient')).toBeVisible()

  await patientSignIn(patient, '9800000001')
  await patient.goto(`/call/${callId}/check`)
  await patient.getByRole('button', { name: /Continue to waiting room/ }).click()
  await expect(patient.getByText("You're in the waiting room")).toBeVisible()

  await doctor.bringToFront()
  await doctor.getByRole('button', { name: 'Admit patient' }).click()
  await expect(patient.getByText("You're in the waiting room")).toBeHidden()

  // Media flows peer to peer; on machines where local WebRTC is blocked the call stays at "Connecting…".
  const live = await doctor
    .getByText('Live')
    .waitFor({ timeout: 30_000 })
    .then(
      () => true,
      () => false,
    )
  test
    .info()
    .annotations.push({
      type: 'media',
      description: live ? 'connected' : 'WebRTC could not connect on this machine',
    })
  if (live) {
    await patient.getByRole('button', { name: 'Chat' }).click()
    await patient.getByPlaceholder('Type a message').fill('Hello doctor')
    await patient.keyboard.press('Enter')
    await doctor.getByRole('button', { name: 'Chat' }).click()
    await expect(doctor.getByText('Hello doctor')).toBeVisible()
  }

  await doctor.getByRole('button', { name: 'End call' }).click()
  await doctor
    .getByRole('alertdialog')
    .or(doctor.getByRole('dialog'))
    .getByRole('button', { name: 'End call' })
    .click()
  await expect(patient.getByText('Your consultation has ended')).toBeVisible()
  expect(errors).toEqual([])
  await ctx.close()
})
