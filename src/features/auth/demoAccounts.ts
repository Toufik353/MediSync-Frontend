/* Demo-only test accounts that exist in the mock seed data (src/mocks/seed.ts). Not real credentials. */
import { DEMO_PASSWORD, DEMO_TOTP } from '@/mocks/seed'

export const DEMO_ACCOUNTS = [
  { role: 'Reception', email: 'reception@sunrise.example', password: DEMO_PASSWORD },
  { role: 'Doctor', email: 'doctor@sunrise.example', password: DEMO_PASSWORD },
  { role: 'Admin', email: 'admin@sunrise.example', password: DEMO_PASSWORD },
  { role: 'Super admin', email: 'support@medisync.example', password: DEMO_PASSWORD },
] as const

export const DEMO_2FA_CODE = DEMO_TOTP
