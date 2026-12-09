import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { env } from '@/shared/lib/env'

async function boot() {
  // No backend yet: the MSW mock API runs in the browser and stands in for the Express REST API.
  if (env.VITE_USE_MOCKS) {
    const { startMockApi } = await import('./mocks/browser')
    await startMockApi()
  }
  const { App } = await import('./app/App')
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()
