import { z } from 'zod'

/** VITE_ env validated at startup (FE-001). Only public build-time values live here. */
const schema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api'),
  VITE_USE_MOCKS: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  VITE_APP_NAME: z.string().default('MediSync'),
  VITE_RAZORPAY_KEY_ID: z.string().optional(),
})

const parsed = schema.safeParse(import.meta.env)
if (!parsed.success) {
  console.error('Invalid VITE_ environment', parsed.error.flatten().fieldErrors)
  throw new Error('Invalid environment configuration. Check .env against .env.example.')
}

export const env = { ...parsed.data, DEV: import.meta.env.DEV }
