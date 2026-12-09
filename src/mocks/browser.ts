import { getResponse, http, HttpResponse } from 'msw'
import { API } from './helpers'
import { authHandlers } from './handlers/auth'
import { clinicHandlers } from './handlers/clinic'
import { appointmentHandlers } from './handlers/appointments'
import { recordHandlers } from './handlers/records'
import { patientHandlers } from './handlers/patient'
import { businessHandlers } from './handlers/business'
import { loadDb } from './db'

// Last: any /api call without a mock gets a clear error instead of falling through to the dev server.
const notMocked = http.all(`${API}/*`, ({ request }) => {
  console.error(`[mock api] No mock for ${request.method} ${new URL(request.url).pathname}`)
  return HttpResponse.json(
    { code: 'NOT_MOCKED', message: 'This action is not available in the demo yet.' },
    { status: 501 },
  )
})
const handlers = [
  ...authHandlers,
  ...clinicHandlers,
  ...appointmentHandlers,
  ...recordHandlers,
  ...patientHandlers,
  ...businessHandlers,
  notMocked,
]

/**
 * Frontend-only mode: the mock API runs inside the page, so it works on a hard reload,
 * with DevTools "Bypass for network" on, and in browsers that block service workers.
 * (A service worker can be skipped by the browser, which made /api calls fall through to Vite as 404.)
 */
export async function startMockApi() {
  loadDb() // seed on first run
  // Remove the service worker an earlier version registered, so it can't serve stale responses.
  if ('serviceWorker' in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations().catch(() => [])
    await Promise.all(
      regs.filter((r) => r.active?.scriptURL.endsWith('/mockServiceWorker.js')).map((r) => r.unregister()),
    )
  }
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
