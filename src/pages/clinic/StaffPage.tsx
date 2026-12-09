import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, UserPlus, Stethoscope, ShieldCheck, ShieldAlert } from 'lucide-react'
import type { Doctor, StaffUser } from '@/shared/api/types'
import { useDoctors, useInviteStaff, useSaveDoctor, useSetStaffStatus, useStaff } from '@/shared/api/queries'
import { ApiError, friendlyMessage, toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { formatMoney } from '@/shared/lib/utils'
import { useStaffSession } from '@/shared/stores/session'
import { Badge, Button, Card, Field, Input, NativeSelect, Skeleton } from '@/shared/ui/primitives'
import { ConfirmDialog, Dialog, DialogContent } from '@/shared/ui/overlays'
import { ErrorState, PageHeader } from '@/shared/ui/domain'
import { DoctorForm } from '@/features/staff/DoctorForm'
import { usePageTitle } from '@/features/auth/session'

const ROLE_LABEL = {
  admin: 'Admin',
  doctor: 'Doctor',
  receptionist: 'Receptionist',
  superadmin: 'Platform',
} as const

/** FE-007: doctors and staff — invite, edit doctor profile and fees, deactivate. */
export function StaffPage() {
  usePageTitle('Staff')
  const can = useCan()
  const me = useStaffSession((s) => s.user)
  const staff = useStaff()
  const doctors = useDoctors()
  const save = useSaveDoctor()
  const setStatus = useSetStaffStatus()
  const [invite, setInvite] = useState(false)
  const [doctor, setDoctor] = useState<Doctor | 'new' | null>(null)
  const [deactivate, setDeactivate] = useState<StaffUser | null>(null)
  if (!can('staff.manage')) return <ErrorState message="Only clinic admins can manage staff." />
  if (staff.error)
    return <ErrorState message={friendlyMessage(staff.error)} onRetry={() => staff.refetch()} />

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Staff"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setInvite(true)}>
              <UserPlus /> Invite staff
            </Button>
            <Button onClick={() => setDoctor('new')}>
              <Stethoscope /> Add doctor
            </Button>
          </div>
        }
      />
      <section className="grid gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Doctors</h2>
        {doctors.isLoading && <Skeleton className="h-20" />}
        <div className="grid gap-2 md:grid-cols-2">
          {doctors.data?.map((d) => (
            <Card key={d.id} className="flex items-start gap-3 p-4">
              <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: d.color }} />
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-medium">
                  {d.name} {!d.active && <Badge variant="muted">Inactive</Badge>}
                </div>
                <div className="text-muted-foreground">
                  {d.specialty} · {d.qualification} · Reg. {d.registrationNo || '—'}
                </div>
                <div className="mt-1 text-xs">
                  Clinic {formatMoney(d.feeClinic)} · Video {formatMoney(d.feeVideo)} · {d.slotMinutes}-min
                  slots
                </div>
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Edit ${d.name}`}
                onClick={() => setDoctor(d)}
              >
                <Pencil />
              </Button>
            </Card>
          ))}
        </div>
      </section>
      <section className="grid gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Team accounts</h2>
        <Card className="divide-y">
          {staff.isLoading && <Skeleton className="h-24" />}
          {staff.data?.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-medium">
                  {u.name} {u.id === me?.id && <span className="text-muted-foreground">(you)</span>}
                </div>
                <div className="truncate text-muted-foreground">{u.email}</div>
              </div>
              <Badge variant="outline">{ROLE_LABEL[u.role]}</Badge>
              {u.twoFactorEnabled ? (
                <span className="flex items-center gap-1 text-xs text-success">
                  <ShieldCheck className="size-3.5" /> 2FA on
                </span>
              ) : (
                (u.role === 'admin' || u.role === 'doctor') && (
                  <span className="flex items-center gap-1 text-xs text-warning">
                    <ShieldAlert className="size-3.5" /> 2FA at next sign-in
                  </span>
                )
              )}
              <Badge variant={u.status === 'active' ? 'success' : u.status === 'invited' ? 'info' : 'muted'}>
                {u.status === 'active' ? 'Active' : u.status === 'invited' ? 'Invite sent' : 'Deactivated'}
              </Badge>
              {u.id !== me?.id &&
                (u.status === 'deactivated' ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setStatus.mutate(
                        { id: u.id, status: 'active' },
                        { onSuccess: () => toast.success('Reactivated'), onError: toastError },
                      )
                    }
                  >
                    Reactivate
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => setDeactivate(u)}>
                    Deactivate
                  </Button>
                ))}
            </div>
          ))}
        </Card>
      </section>

      <InviteDialog open={invite} onOpenChange={setInvite} />
      <Dialog open={!!doctor} onOpenChange={(o) => !o && setDoctor(null)}>
        <DialogContent title={doctor === 'new' ? 'Add doctor' : 'Edit doctor'} wide>
          {doctor && (
            <DoctorForm
              key={doctor === 'new' ? 'new' : doctor.id}
              doctor={doctor === 'new' ? undefined : doctor}
              showEmail={doctor === 'new'}
              submitLabel={doctor === 'new' ? 'Add doctor and send invite' : 'Save changes'}
              onSubmit={async (d) => {
                try {
                  await save.mutateAsync(doctor === 'new' ? d : { ...d, id: doctor.id })
                  toast.success(doctor === 'new' ? 'Doctor added. An invite email was sent.' : 'Saved')
                  setDoctor(null)
                } catch (e) {
                  if (e instanceof ApiError && e.code === 'PLAN_LIMIT')
                    toast.error('Your plan’s doctor limit is reached. Upgrade in Billing to add more.')
                  else toastError(e)
                }
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!deactivate}
        onOpenChange={(o) => !o && setDeactivate(null)}
        title={`Deactivate ${deactivate?.name}?`}
        description="They are signed out everywhere and can no longer sign in. Their past records stay. You can reactivate them later."
        confirmLabel="Deactivate"
        loading={setStatus.isPending}
        onConfirm={() =>
          deactivate &&
          setStatus.mutate(
            { id: deactivate.id, status: 'deactivated' },
            { onSuccess: () => (toast.success('Deactivated'), setDeactivate(null)), onError: toastError },
          )
        }
      />
    </div>
  )
}

function InviteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const inv = useInviteStaff()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'receptionist' | 'admin'>('receptionist')
  const [err, setErr] = useState<string | undefined>()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Invite staff"
        description="They get an email link to set a password. Admins must also set up two-factor sign-in."
      >
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            setErr(undefined)
            inv.mutate(
              { name: name.trim(), email: email.trim(), role },
              {
                onSuccess: () => {
                  toast.success(`Invite sent to ${email}`)
                  onOpenChange(false)
                  setName('')
                  setEmail('')
                },
                onError: (e) =>
                  e instanceof ApiError && e.fields?.email ? setErr(e.fields.email) : toastError(e),
              },
            )
          }}
        >
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </Field>
          <Field label="Email" error={err}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field
            label="Role"
            hint={
              role === 'receptionist'
                ? 'Front desk: bookings, queue, payments. Sees limited patient details.'
                : 'Full access to settings, staff and billing.'
            }
          >
            <NativeSelect value={role} onChange={(e) => setRole(e.target.value as 'receptionist' | 'admin')}>
              <option value="receptionist">Receptionist</option>
              <option value="admin">Admin</option>
            </NativeSelect>
          </Field>
          <Button type="submit" loading={inv.isPending}>
            Send invite
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
