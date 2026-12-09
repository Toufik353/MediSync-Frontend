import { useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { friendlyMessage, toastError } from '@/shared/api/client'
import { useStaffSession } from '@/shared/stores/session'
import { Button, Field, Input, Skeleton } from '@/shared/ui/primitives'
import { ErrorState } from '@/shared/ui/domain'
import { authApi, homeFor, usePageTitle } from '@/features/auth/session'
import { passwordSchema } from './ResetPage'

export function InvitePage() {
  usePageTitle('Accept invite')
  const { token } = useParams()
  const nav = useNavigate()
  const setStaff = useStaffSession((s) => s.setStaff)
  const invite = useQuery({
    queryKey: ['invite', token],
    queryFn: () => authApi.invite(token!),
    retry: false,
  })
  const { register, handleSubmit, formState } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    mode: 'onBlur',
  })

  if (invite.isLoading) return <Skeleton className="h-64" />
  if (invite.error) return <ErrorState message={friendlyMessage(invite.error)} />
  const inv = invite.data!
  return (
    <form
      className="grid gap-4"
      onSubmit={handleSubmit(async (f) => {
        try {
          const r = await authApi.acceptInvite(token!, f.password)
          if (r.twoFactorSetupRequired)
            return nav('/auth/2fa/setup', { state: { challengeId: r.challengeId } })
          setStaff(r.accessToken!, r.user!)
          nav(homeFor(r.user!), { replace: true })
        } catch (e) {
          toastError(e)
        }
      })}
    >
      <div>
        <h1 className="text-2xl font-semibold">Join {inv.clinicName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hi {inv.name}, you’ve been invited as <b>{inv.role}</b>. Set a password for {inv.email}.
        </p>
      </div>
      <Field
        label="Password"
        htmlFor="pw"
        error={formState.errors.password?.message}
        hint="10+ characters with an uppercase letter and a number"
      >
        <Input id="pw" type="password" autoComplete="new-password" {...register('password')} />
      </Field>
      <Field label="Confirm password" htmlFor="pw2" error={formState.errors.confirm?.message}>
        <Input id="pw2" type="password" autoComplete="new-password" {...register('confirm')} />
      </Field>
      <Button type="submit" loading={formState.isSubmitting}>
        Accept and continue
      </Button>
    </form>
  )
}
