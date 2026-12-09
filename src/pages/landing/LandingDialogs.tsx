import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ApiError, toastError } from '@/shared/api/client'
import { Button, Field, Input } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { authApi } from '@/features/auth/session'
import { passwordSchema } from '@/pages/auth/ResetPage'

const signupSchema = z
  .object({
    clinicName: z.string().trim().min(3, 'Enter your clinic name'),
    name: z.string().trim().min(2, 'Enter your name'),
    email: z.email('Enter a valid email'),
    phone: z.string().refine((v) => v.replace(/\D/g, '').length >= 10, 'Enter a 10-digit mobile number'),
    city: z.string().trim().min(2, 'Enter your city'),
  })
  .and(passwordSchema)
type Signup = z.infer<typeof signupSchema>

export function SignupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const f = useForm<Signup>({ resolver: zodResolver(signupSchema) })
  const e = f.formState.errors as Partial<Record<string, { message?: string }>>
  const submit = f.handleSubmit(async (v) => {
    try {
      const r = await authApi.signup({
        clinicName: v.clinicName,
        name: v.name,
        email: v.email,
        password: v.password,
        phone: v.phone,
        city: v.city,
      })
      toast.success('Clinic created. Now secure your account with two-factor sign-in.')
      nav('/auth/2fa/setup', { state: { challengeId: r.challengeId, next: '/clinic/onboarding' } })
    } catch (err) {
      if (err instanceof ApiError && err.fields?.email) f.setError('email', { message: err.fields.email })
      else toastError(err)
    }
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Start your free trial" description="14 days, all features, no card needed.">
        <form className="grid gap-3" onSubmit={submit} noValidate>
          <Field label="Clinic name" error={e.clinicName?.message}>
            <Input {...f.register('clinicName')} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Your name" error={e.name?.message}>
              <Input {...f.register('name')} autoComplete="name" />
            </Field>
            <Field label="City" error={e.city?.message}>
              <Input {...f.register('city')} />
            </Field>
          </div>
          <Field label="Work email" error={e.email?.message}>
            <Input type="email" {...f.register('email')} autoComplete="email" />
          </Field>
          <Field label="Mobile" error={e.phone?.message}>
            <Input {...f.register('phone')} inputMode="tel" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Password" error={e.password?.message} hint="10+ characters, a capital and a number">
              <Input type="password" {...f.register('password')} autoComplete="new-password" />
            </Field>
            <Field label="Confirm password" error={e.confirm?.message}>
              <Input type="password" {...f.register('confirm')} autoComplete="new-password" />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            By continuing you agree to the Terms and the Privacy Policy.
          </p>
          <Button type="submit" loading={f.formState.isSubmitting}>
            Create clinic
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function DemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [sent, setSent] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(o) => (onOpenChange(o), !o && setSent(false))}>
      <DialogContent title="Book a demo" description="A 20-minute walkthrough with our team.">
        {sent ? (
          <p className="text-sm">Thanks! We will call you within one working day to fix a time.</p>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(ev) => {
              ev.preventDefault()
              setSent(true)
            }}
          >
            <Field label="Name">
              <Input required minLength={2} />
            </Field>
            <Field label="Mobile">
              <Input required inputMode="tel" pattern="[0-9+ ]{10,}" />
            </Field>
            <Field label="Clinic and city">
              <Input required />
            </Field>
            <Button type="submit">Request a call</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
