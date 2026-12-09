import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toastError } from '@/shared/api/client'
import { useClinic, useUpdateClinic } from '@/shared/api/queries'
import { Button, Field, Input, Textarea } from '@/shared/ui/primitives'

const detailsSchema = z.object({
  name: z.string().min(3, 'Required'),
  phone: z.string().regex(/^\+?\d[\d\s-]{8,}$/, 'Enter a valid phone'),
  email: z.email('Enter a valid email'),
  address: z.string().min(5, 'Required'),
  city: z.string().min(2, 'Required'),
  about: z.string().optional(),
})

export function DetailsStep({ onNext }: { onNext: () => void }) {
  const clinic = useClinic().data!
  const update = useUpdateClinic()
  const { register, handleSubmit, formState } = useForm<z.infer<typeof detailsSchema>>({
    resolver: zodResolver(detailsSchema),
    mode: 'onBlur',
    defaultValues: {
      name: clinic.name,
      phone: clinic.phone,
      email: clinic.email,
      address: clinic.address,
      city: clinic.city,
      about: clinic.about ?? '',
    },
  })
  const e = formState.errors
  return (
    <form
      className="grid gap-3"
      onSubmit={handleSubmit((v) => update.mutateAsync(v).then(onNext).catch(toastError))}
    >
      <h2 className="font-semibold">Clinic details</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Clinic name" htmlFor="c-name" error={e.name?.message}>
          <Input id="c-name" {...register('name')} />
        </Field>
        <Field label="Phone" htmlFor="c-phone" error={e.phone?.message}>
          <Input id="c-phone" {...register('phone')} />
        </Field>
        <Field label="Email" htmlFor="c-email" error={e.email?.message}>
          <Input id="c-email" type="email" {...register('email')} />
        </Field>
        <Field label="City" htmlFor="c-city" error={e.city?.message}>
          <Input id="c-city" {...register('city')} />
        </Field>
      </div>
      <Field label="Address" htmlFor="c-addr" error={e.address?.message}>
        <Input id="c-addr" {...register('address')} />
      </Field>
      <Field label="About (shown on your booking page)" htmlFor="c-about">
        <Textarea id="c-about" rows={2} {...register('about')} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={formState.isSubmitting}>
          Save and continue
        </Button>
      </div>
    </form>
  )
}
