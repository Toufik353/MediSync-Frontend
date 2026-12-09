import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Doctor } from '@/shared/api/types'
import { Button, Checkbox, Field, Input, NativeSelect, Textarea } from '@/shared/ui/primitives'
import { FileDropzone, uploadFile } from '@/shared/ui/files'
import { toastError } from '@/shared/api/client'

const schema = z
  .object({
    name: z.string().min(3, 'Enter the doctor’s full name'),
    specialty: z.string().min(2, 'Required'),
    qualification: z.string().min(2, 'Required'),
    registrationNo: z.string().min(3, 'Registration number is required before the first prescription'),
    feeClinic: z.number({ error: 'Enter an amount' }).min(0).max(100000),
    feeVideo: z.number({ error: 'Enter an amount' }).min(0).max(100000),
    slotMinutes: z.number(),
    bio: z.string().optional(),
    email: z.union([z.email('Enter a valid email'), z.literal('')]).optional(),
    isMe: z.boolean().optional(),
  })
  .refine((v) => v.isMe || !!v.email, { message: 'Email is needed to send the invite', path: ['email'] })

export type DoctorFormValues = z.infer<typeof schema>

export function DoctorForm({
  doctor,
  onSubmit,
  submitLabel = 'Save doctor',
  allowIsMe,
  showEmail = true,
}: {
  doctor?: Doctor
  onSubmit: (d: Partial<Doctor> & { email?: string; isMe?: boolean }) => Promise<unknown>
  submitLabel?: string
  allowIsMe?: boolean
  showEmail?: boolean
}) {
  const [signature, setSignature] = useState<{ fileId: string; preview: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const { register, handleSubmit, formState, watch, reset } = useForm<DoctorFormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: {
      name: doctor?.name ?? '',
      specialty: doctor?.specialty ?? '',
      qualification: doctor?.qualification ?? '',
      registrationNo: doctor?.registrationNo ?? '',
      feeClinic: (doctor?.feeClinic ?? 50000) / 100,
      feeVideo: (doctor?.feeVideo ?? 40000) / 100,
      slotMinutes: doctor?.slotMinutes ?? 15,
      bio: doctor?.bio ?? '',
      email: '',
      isMe: false,
    },
  })
  useEffect(() => {
    if (!doctor?.signatureFileId) return
    setSignature({ fileId: doctor.signatureFileId, preview: `/api/public/files/${doctor.signatureFileId}` })
  }, [doctor?.signatureFileId])
  const isMe = watch('isMe')
  const e = formState.errors

  return (
    <form
      className="grid gap-3"
      noValidate
      onSubmit={handleSubmit(async (v) => {
        await onSubmit({
          id: doctor?.id,
          name: v.name,
          specialty: v.specialty,
          qualification: v.qualification,
          registrationNo: v.registrationNo,
          feeClinic: Math.round(v.feeClinic * 100),
          feeVideo: Math.round(v.feeVideo * 100),
          slotMinutes: v.slotMinutes,
          bio: v.bio,
          signatureFileId: signature?.fileId ?? null,
          email: v.isMe ? undefined : v.email || undefined,
          isMe: v.isMe,
        })
        if (!doctor) {
          reset()
          setSignature(null)
        }
      })}
    >
      {allowIsMe && (
        <label className="flex items-center gap-2 rounded-md bg-muted p-2 text-sm">
          <Checkbox {...register('isMe')} /> I am also a doctor at this clinic (use my account)
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="d-name" error={e.name?.message}>
          <Input id="d-name" placeholder="Dr. …" {...register('name')} />
        </Field>
        <Field label="Specialty" htmlFor="d-spec" error={e.specialty?.message}>
          <Input id="d-spec" placeholder="General Physician" {...register('specialty')} />
        </Field>
        <Field label="Qualification" htmlFor="d-qual" error={e.qualification?.message}>
          <Input id="d-qual" placeholder="MBBS, MD" {...register('qualification')} />
        </Field>
        <Field label="Medical council reg. no." htmlFor="d-reg" error={e.registrationNo?.message}>
          <Input id="d-reg" placeholder="KMC 12345" {...register('registrationNo')} />
        </Field>
        <Field label="Clinic fee (₹)" htmlFor="d-fee" error={e.feeClinic?.message}>
          <Input id="d-fee" type="number" min={0} {...register('feeClinic', { valueAsNumber: true })} />
        </Field>
        <Field label="Video fee (₹)" htmlFor="d-vfee" error={e.feeVideo?.message}>
          <Input id="d-vfee" type="number" min={0} {...register('feeVideo', { valueAsNumber: true })} />
        </Field>
        <Field label="Default slot length" htmlFor="d-slot">
          <NativeSelect id="d-slot" {...register('slotMinutes', { valueAsNumber: true })}>
            {[10, 15, 20, 30].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </NativeSelect>
        </Field>
        {showEmail && !doctor && !isMe && (
          <Field label="Email (for invite)" htmlFor="d-email" error={e.email?.message}>
            <Input id="d-email" type="email" {...register('email')} />
          </Field>
        )}
      </div>
      <Field label="Short bio (shown on booking page)" htmlFor="d-bio">
        <Textarea id="d-bio" rows={2} {...register('bio')} />
      </Field>
      <Field label="Signature (printed on prescriptions)">
        <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
          <FileDropzone
            compact
            multiple={false}
            accept={{ 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] }}
            label={uploading ? 'Uploading…' : 'Upload a signature image (PNG/JPG)'}
            onFiles={async ([f]) => {
              if (!f) return
              setUploading(true)
              try {
                const up = await uploadFile(f)
                setSignature({ fileId: up.fileId, preview: URL.createObjectURL(f) })
              } catch (err) {
                toastError(err)
              } finally {
                setUploading(false)
              }
            }}
          />
          <div className="flex h-20 items-center justify-center rounded-md border bg-white">
            {signature ? (
              <img
                src={signature.preview}
                alt="Signature preview"
                className="max-h-16 max-w-full object-contain"
              />
            ) : (
              <span className="text-xs text-muted-foreground">No signature</span>
            )}
          </div>
        </div>
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={formState.isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
