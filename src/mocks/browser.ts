import { getResponse } from 'msw'
import { setupWorker } from 'msw/browser'
import { authHandlers } from './handlers/auth'
import { clinicHandlers } from './handlers/clinic'
import { appointmentHandlers } from './handlers/appointments'
import { recordHandlers } from './handlers/records'
import { patientHandlers } from './handlers/patient'
import { businessHandlers } from './handlers/business'
import { loadDb } from './db'

const handlers = [...authHandlers, ...clinicHandlers, ...appointmentHandlers, ...recordHandlers, ...patientHandlers, ...businessHandlers]

export async function startMockApi() {
  loadDb() // seed on first run
  try {
    await setupWorker(...handlers).start({ onUnhandledRequest: 'bypass', quiet: true })
  } catch (err) {
    // Some embedded browsers block service workers. Fall back to patching fetch/XHR in the page.
    console.warn('[mock api] Service worker unavailable, using in-page interception instead.', err)
    const realFetch = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      const request = new Request(input, init)
      const mocked = await getResponse(handlers, request)
      return mocked ?? realFetch(input, init)
    }
    // XHR (file uploads with progress) is intercepted by MSW's XHR interceptor.
    const { setupServer } = await import('msw/native')
    setupServer(...handlers).listen({ onUnhandledRequest: 'bypass' })
  }
}
