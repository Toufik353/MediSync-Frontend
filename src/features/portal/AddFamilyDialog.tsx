import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, toastError } from '@/shared/api/client'
import type { Gender, Patient } from '@/shared/api/types'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Field, Input, NativeSelect } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'

export function AddFamilyDialog({
  open,
  onOpenChange,
  onAdded,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onAdded: (p: Patient) => void
}) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [gender, setGender] = useState<Gender>('female')
  const m = useMutation({
    mutationFn: () =>
      api<Patient>('/patient/family', {
        method: 'POST',
        auth: 'patient',
        body: { name: name.trim(), dob: dob || undefined, gender },
      }),
    onSuccess: (p) => {
      const s = usePatientSession.getState()
      usePatientSession.setState({ patients: [...s.patients, p] })
      void qc.invalidateQueries({ queryKey: ['portal', 'me'] })
      onAdded(p)
      onOpenChange(false)
      setName('')
      setDob('')
      toast.success(`${p.name} added`)
    },
    onError: toastError,
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add a family member"
        description="They will share your mobile number for bookings and messages."
      >
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim().length >= 2) m.mutate()
          }}
        >
          <Field label="Full name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              required
              minLength={2}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date of birth">
              <Input
                type="date"
                value={dob}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDob(e.target.value)}
              />
            </Field>
            <Field label="Gender">
              <NativeSelect value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </NativeSelect>
            </Field>
          </div>
          <Button type="submit" loading={m.isPending}>
            Add
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
