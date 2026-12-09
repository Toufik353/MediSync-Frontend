import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, toastError } from '@/shared/api/client'
import type { StaffUser } from '@/shared/api/types'
import { useDoctors, useSaveDoctor } from '@/shared/api/queries'
import { useStaffSession } from '@/shared/stores/session'
import { Badge, Button } from '@/shared/ui/primitives'
import { DoctorForm } from '@/features/staff/DoctorForm'

export function DoctorsStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const doctors = useDoctors()
  const save = useSaveDoctor()
  const user = useStaffSession((s) => s.user)
  const qc = useQueryClient()
  const list = doctors.data ?? []
  return (
    <div className="grid gap-4">
      <h2 className="font-semibold">Doctors</h2>
      {list.length > 0 && (
        <div className="grid gap-2">
          {list.map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
              <div>
                <div className="font-medium">{d.name}</div>
                <div className="text-xs text-muted-foreground">
                  {d.specialty} · Reg. {d.registrationNo}
                </div>
              </div>
              <Badge variant="success">Added</Badge>
            </div>
          ))}
        </div>
      )}
      <div className="rounded-lg border p-4">
        <div className="mb-3 text-sm font-medium">
          {list.length ? 'Add another doctor' : 'Add your first doctor'}
        </div>
        <DoctorForm
          allowIsMe={!user?.doctorId}
          submitLabel="Add doctor"
          onSubmit={async (d) => {
            try {
              await save.mutateAsync(d)
              toast.success(d.isMe ? 'You are set up as a doctor' : 'Doctor added. An invite email was sent.')
              if (d.isMe) {
                // Refresh my permissions (now includes clinical work).
                const me = await api<StaffUser>('/auth/me')
                useStaffSession.getState().setStaff(useStaffSession.getState().accessToken!, me)
                qc.invalidateQueries()
              }
            } catch (err) {
              toastError(err)
            }
          }}
        />
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button disabled={!list.length} onClick={onNext}>
          Continue
        </Button>
      </div>
    </div>
  )
}
