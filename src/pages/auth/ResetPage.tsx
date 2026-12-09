import { useNavigate, useParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { toastError } from '@/shared/api/client'
import { Button, Field, Input } from '@/shared/ui/primitives'
import { authApi, usePageTitle } from '@/features/auth/session'

export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'At least 10 characters')
      .regex(/[A-Z]/, 'Add an uppercase letter')
      .regex(/[0-9]/, 'Add a number'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })

export function ResetPage() {
  usePageTitle('Set new password')
  const { token } = useParams()
  const nav = useNavigate()
  const { register, handleSubmit, formState } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    mode: 'onBlur',
  })
  return (
    <form
      className="grid gap-4"
      onSubmit={handleSubmit(async (f) => {
        try {
          await authApi.reset(token!, f.password)
          toast.success('Password updated. Please sign in.')
          nav('/auth/login', { replace: true })
        } catch (e) {
          toastError(e)
        }
      })}
    >
      <h1 className="text-2xl font-semibold">Set a new password</h1>
      <Field
        label="New password"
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
        Save password
      </Button>
    </form>
  )
}
