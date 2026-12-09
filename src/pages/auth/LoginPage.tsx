import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Stethoscope, UserCog, ClipboardList, Shield } from 'lucide-react'
import { ApiError, friendlyMessage } from '@/shared/api/client'
import { env } from '@/shared/lib/env'
import { useStaffSession } from '@/shared/stores/session'
import { Button, Field, Input } from '@/shared/ui/primitives'
import { authApi, homeFor, usePageTitle } from '@/features/auth/session'
import { DEMO_ACCOUNTS } from '@/features/auth/demoAccounts'

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})
type Form = z.infer<typeof schema>

export function LoginPage() {
  usePageTitle('Sign in')
  const nav = useNavigate()
  const [params] = useSearchParams()
  const setStaff = useStaffSession((s) => s.setStaff)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, setValue, formState } = useForm<Form>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
  })
  const next = params.get('next')?.startsWith('/') ? params.get('next')! : null

  const onSubmit = async (f: Form) => {
    setError(null)
    try {
      const r = await authApi.login(f.email, f.password)
      if (r.twoFactorRequired) return nav('/auth/2fa', { state: { challengeId: r.challengeId, next } })
      if (r.twoFactorSetupRequired)
        return nav('/auth/2fa/setup', { state: { challengeId: r.challengeId, next } })
      setStaff(r.accessToken!, r.user!)
      nav(next ?? homeFor(r.user!), { replace: true })
    } catch (e) {
      setError(e instanceof ApiError ? friendlyMessage(e) : 'Could not sign in. Check your connection.')
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">For doctors, reception and clinic admins.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 grid gap-4" noValidate>
        <Field label="Email" htmlFor="email" error={formState.errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            aria-invalid={!!formState.errors.email}
            {...register('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!formState.errors.password}
            {...register('password')}
          />
        </Field>
        {error && (
          <p role="alert" className="rounded-md bg-danger-soft p-2.5 text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" loading={formState.isSubmitting} size="lg">
          Sign in
        </Button>
        <Link to="/auth/forgot" className="text-center text-sm text-primary hover:underline">
          Forgot password?
        </Link>
      </form>

      {env.VITE_USE_MOCKS && (
        <div className="mt-8 rounded-lg border border-dashed p-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Demo accounts (mock data)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button
                key={a.email}
                type="button"
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={() => {
                  setValue('email', a.email)
                  setValue('password', a.password)
                  void handleSubmit(onSubmit)()
                }}
              >
                {a.role === 'Doctor' ? (
                  <Stethoscope />
                ) : a.role === 'Reception' ? (
                  <ClipboardList />
                ) : a.role === 'Admin' ? (
                  <UserCog />
                ) : (
                  <Shield />
                )}
                {a.role}
              </Button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Two-factor code in demo mode: shown on the next screen.
          </p>
        </div>
      )}
    </div>
  )
}
