import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle } from 'lucide-react'
import type { Patient } from '@/shared/api/types'
import { useCreatePatient } from '@/shared/api/queries'
import { ApiError, toastError } from '@/shared/api/client'
import { Button, Field, Input, NativeSelect } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { normalisePhone } from './WalkInDialog'

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter the full name'),
    phone: z.string().refine((v) => v.replace(/\D/g, '').length >= 10, 'Enter a 10-digit mobile number'),
    gender: z.enum(['female', 'male', 'other']),
    dob: z.string().optional(),
    age: z.string().optional(),
    email: z.union([z.literal(''), z.email('Enter a valid email')]).optional(),
  })
  .refine((v) => v.dob || v.age, { message: 'Enter date of birth or age', path: ['age'] })
type Form = z.infer<typeof schema>

/** FE-015: create a patient; warns about a likely duplicate (same phone + name) before saving. */
export function NewPatientDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onCreated?: (p: Patient) => void
}) {
  const create = useCreatePatient()
  const [dupe, setDupe] = useState(false)
  const f = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { gender: 'female', name: '', phone: '', dob: '', age: '', email: '' },
  })
  const submit = (v: Form, force = false) =>
    create.mutate(
      {
        name: v.name.trim(),
        phone: normalisePhone(v.phone),
        gender: v.gender,
        dob: v.dob || null,
        ageYears: v.dob ? null : v.age ? Number(v.age) : null,
        email: v.email || null,
        force,
      },
      {
        onSuccess: (p) => {
          onCreated?.(p)
          onOpenChange(false)
          f.reset()
          setDupe(false)
        },
        onError: (e) =>
          e instanceof ApiError && e.code === 'DUPLICATE_PATIENT' ? setDupe(true) : toastError(e),
      },
    )
  const e = f.formState.errors
  return (
    <Dialog open={open} onOpenChange={(o) => (onOpenChange(o), !o && setDupe(false))}>
      <DialogContent title="New patient">
        <form className="grid gap-3" autoComplete="off" onSubmit={f.handleSubmit((v) => submit(v))}>
          <Field label="Full name" error={e.name?.message}>
            <Input {...f.register('name')} autoFocus />
          </Field>
          <Field label="Mobile number" error={e.phone?.message}>
            <Input {...f.register('phone')} inputMode="tel" placeholder="98XXXXXXXX" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Gender">
              <NativeSelect {...f.register('gender')}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </NativeSelect>
            </Field>
            <Field label="Date of birth">
              <Input type="date" {...f.register('dob')} max={new Date().toISOString().slice(0, 10)} />
            </Field>
            <Field label="or Age" error={e.age?.message}>
              <Input {...f.register('age')} inputMode="numeric" />
            </Field>
          </div>
          <Field label="Email (optional)" error={e.email?.message}>
            <Input type="email" {...f.register('email')} />
          </Field>
          {dupe && (
            <div role="alert" className="flex gap-2 rounded-lg bg-warning-soft p-3 text-sm">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <div className="grid gap-2">
                <span>
                  A patient with this name and mobile number already exists. Search for them instead, or
                  create a separate record anyway.
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-fit"
                  onClick={f.handleSubmit((v) => submit(v, true))}
                >
                  Create anyway
                </Button>
              </div>
            </div>
          )}
          <Button type="submit" loading={create.isPending}>
            Create patient
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
