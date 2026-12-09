import { useEffect, useState } from 'react'
import { Printer, UserPlus, Search } from 'lucide-react'
import type { AppointmentWithRefs, Gender, Patient } from '@/shared/api/types'
import { matchPatients, useDoctors, useWalkIn } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { cn, fmtTime, formatMoney } from '@/shared/lib/utils'
import { usePrefs } from '@/shared/stores/prefs'
import { Button, Field, Input, NativeSelect } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { PatientBadge } from '@/shared/ui/domain'

export const normalisePhone = (raw: string) => {
  const d = raw.replace(/\D/g, '')
  return d.length === 10
    ? `+91${d}`
    : d.length === 12 && d.startsWith('91')
      ? `+${d}`
      : raw.startsWith('+')
        ? raw
        : `+${d}`
}

/** FE-011: phone first → show matches → select or create → assign doctor → big token + print slip. */
export function WalkInDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const doctors = useDoctors()
  const activeDoctor = usePrefs((s) => s.activeDoctorId)
  const walkIn = useWalkIn()
  const [phone, setPhone] = useState('')
  const [matches, setMatches] = useState<Patient[] | null>(null)
  const [selected, setSelected] = useState<Patient | 'new' | null>(null)
  const [np, setNp] = useState<{ name: string; age: string; dob: string; gender: Gender }>({
    name: '',
    age: '',
    dob: '',
    gender: 'female',
  })
  const [doctorId, setDoctorId] = useState('')
  const [result, setResult] = useState<AppointmentWithRefs | null>(null)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!open) {
      setPhone('')
      setMatches(null)
      setSelected(null)
      setNp({ name: '', age: '', dob: '', gender: 'female' })
      setResult(null)
    }
  }, [open])
  useEffect(() => {
    const list = doctors.data?.filter((d) => d.active) ?? []
    if (!doctorId && list.length)
      setDoctorId(
        activeDoctor !== 'all' && list.some((d) => d.id === activeDoctor) ? activeDoctor : list[0]!.id,
      )
  }, [doctors.data, doctorId, activeDoctor])

  const digits = phone.replace(/\D/g, '')
  const lookup = async () => {
    setSearching(true)
    try {
      const m = await matchPatients(normalisePhone(phone))
      setMatches(m)
      setSelected(m.length ? null : 'new')
    } catch (e) {
      toastError(e)
    } finally {
      setSearching(false)
    }
  }

  const duplicateName =
    selected === 'new' && np.name.trim().length > 2
      ? matches?.find((m) => m.name.toLowerCase() === np.name.trim().toLowerCase())
      : undefined

  const submit = () => {
    if (!selected) return
    walkIn.mutate(
      selected === 'new'
        ? {
            doctorId,
            newPatient: {
              name: np.name.trim(),
              phone: normalisePhone(phone),
              gender: np.gender,
              dob: np.dob || null,
              ageYears: np.dob ? null : np.age ? Number(np.age) : null,
            },
          }
        : { doctorId, patientId: selected.id },
      { onSuccess: setResult, onError: toastError },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={result ? 'Token issued' : 'Walk-in patient'}
        description={result ? undefined : 'Start with the phone number to avoid duplicate records.'}
      >
        {result ? (
          <div className="grid gap-4">
            <div className="print-area rounded-lg border-2 border-dashed p-6 text-center">
              <div className="text-sm text-muted-foreground">Token</div>
              <div className="text-7xl font-bold tabular-nums text-primary">{result.token}</div>
              <div className="mt-2 font-medium">{result.doctor.name}</div>
              <div className="text-sm text-muted-foreground">
                {result.patient.name} · {fmtTime(result.start)} · Fee {formatMoney(result.fee)}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer /> Print slip
              </Button>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (digits.length >= 10) void lookup()
              }}
            >
              <Field label="Mobile number" htmlFor="wi-phone" className="flex-1">
                <Input
                  id="wi-phone"
                  inputMode="tel"
                  autoFocus
                  autoComplete="off"
                  placeholder="98xxxxxxxx"
                  value={phone}
                  onChange={(e) => (setPhone(e.target.value), setMatches(null), setSelected(null))}
                />
              </Field>
              <Button type="submit" variant="outline" disabled={digits.length < 10} loading={searching}>
                <Search /> Find
              </Button>
            </form>

            {matches && (
              <div className="grid gap-2">
                {matches.length > 0 && (
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {matches.length} patient(s) with this number
                  </div>
                )}
                {matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelected(m)}
                    className={cn(
                      'cursor-pointer rounded-md border p-2.5 text-left hover:border-primary/50',
                      selected !== 'new' && selected?.id === m.id && 'border-primary bg-primary-soft',
                    )}
                  >
                    <PatientBadge name={m.name} ageYears={m.ageYears} gender={m.gender} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelected('new')}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-md border border-dashed p-2.5 text-sm hover:border-primary/50',
                    selected === 'new' && 'border-primary bg-primary-soft',
                  )}
                >
                  <UserPlus className="size-4" />{' '}
                  {matches.length ? 'Someone else on this number (new patient)' : 'New patient'}
                </button>
              </div>
            )}

            {selected === 'new' && (
              <div className="grid gap-3 rounded-lg bg-muted/60 p-3 sm:grid-cols-2">
                <Field
                  label="Full name"
                  htmlFor="wi-name"
                  className="sm:col-span-2"
                  error={
                    duplicateName
                      ? `${duplicateName.name} already exists on this number. Select them above instead.`
                      : undefined
                  }
                >
                  <Input
                    id="wi-name"
                    autoComplete="off"
                    value={np.name}
                    onChange={(e) => setNp({ ...np, name: e.target.value })}
                  />
                </Field>
                <Field label="Date of birth" htmlFor="wi-dob" hint="Or enter age">
                  <Input
                    id="wi-dob"
                    type="date"
                    value={np.dob}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setNp({ ...np, dob: e.target.value })}
                  />
                </Field>
                <Field label="Age (years)" htmlFor="wi-age">
                  <Input
                    id="wi-age"
                    type="number"
                    min={0}
                    max={120}
                    disabled={!!np.dob}
                    value={np.age}
                    onChange={(e) => setNp({ ...np, age: e.target.value })}
                  />
                </Field>
                <Field label="Gender" htmlFor="wi-g">
                  <NativeSelect
                    id="wi-g"
                    value={np.gender}
                    onChange={(e) => setNp({ ...np, gender: e.target.value as Gender })}
                  >
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </NativeSelect>
                </Field>
              </div>
            )}

            {selected && (
              <Field label="Doctor" htmlFor="wi-doc">
                <NativeSelect id="wi-doc" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                  {doctors.data
                    ?.filter((d) => d.active)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} · {formatMoney(d.feeClinic)}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={submit}
                loading={walkIn.isPending}
                disabled={
                  !selected ||
                  !doctorId ||
                  (selected === 'new' &&
                    (np.name.trim().length < 2 || (!np.dob && !np.age) || !!duplicateName))
                }
              >
                Check in and issue token
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
