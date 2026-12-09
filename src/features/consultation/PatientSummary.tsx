import { useState } from 'react'
import { toast } from 'sonner'
import type { Patient } from '@/shared/api/types'
import { usePatientVisits, useUpdatePatient, type ConsultationPayload } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { fmtDate } from '@/shared/lib/utils'
import { Badge, Button, Card, Field, Input } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { AllergyBadges, PatientBadge } from '@/shared/ui/domain'

export function PatientSummary({ data }: { data: ConsultationPayload }) {
  const p = data.patient
  const visits = usePatientVisits(p.id)
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Card className="grid content-start gap-3 p-4">
      <PatientBadge name={p.name} ageYears={p.ageYears} gender={p.gender} allergies={p.allergies} size="lg" />
      <div className="flex flex-wrap gap-1.5">
        {p.bloodGroup && <Badge variant="outline">Blood {p.bloodGroup}</Badge>}
        <AllergyBadges allergies={p.allergies} />
        {!p.allergies.length && <Badge variant="muted">No known allergies</Badge>}
        {p.conditions.map((c) => (
          <Badge key={c} variant="info">
            {c}
          </Badge>
        ))}
      </div>
      <QuickClinicalEdit patient={p} />
      {data.appointment.reason && (
        <div className="rounded-md bg-muted p-2 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Reason given when booking</span>
          <div>{data.appointment.reason}</div>
        </div>
      )}
      <div>
        <h3 className="mb-1.5 text-sm font-semibold">Past visits</h3>
        {!visits.data?.length && <p className="text-sm text-muted-foreground">First visit.</p>}
        <ol className="grid gap-1.5">
          {visits.data
            ?.filter((x) => x.id !== data.visit.id)
            .slice(0, 6)
            .map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setOpen(open === x.id ? null : x.id)}
                  className="w-full cursor-pointer rounded-md border p-2 text-left text-sm hover:bg-muted/50"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-medium">{x.diagnosis.join(', ') || 'Consultation'}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {fmtDate(x.date, { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                  {open === x.id && (
                    <div className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
                      <span>{x.complaints}</span>
                      {x.vitals.bpSystolic && (
                        <span>
                          BP {x.vitals.bpSystolic}/{x.vitals.bpDiastolic} · Wt {x.vitals.weightKg ?? '—'} kg
                        </span>
                      )}
                      <span>{x.doctorName}</span>
                    </div>
                  )}
                </button>
              </li>
            ))}
        </ol>
      </div>
    </Card>
  )
}

function QuickClinicalEdit({ patient }: { patient: Patient }) {
  const [open, setOpen] = useState(false)
  const [allergies, setAllergies] = useState(patient.allergies.join(', '))
  const [conditions, setConditions] = useState(patient.conditions.join(', '))
  const [blood, setBlood] = useState(patient.bloodGroup ?? '')
  const upd = useUpdatePatient(patient.id)
  const split = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  return (
    <>
      <button
        type="button"
        className="w-fit text-xs text-primary hover:underline"
        onClick={() => setOpen(true)}
      >
        Edit allergies & conditions
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Allergies and conditions">
          <Field label="Allergies (comma separated)" htmlFor="qa-all">
            <Input
              id="qa-all"
              autoComplete="off"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
            />
          </Field>
          <Field label="Chronic conditions" htmlFor="qa-cond">
            <Input
              id="qa-cond"
              autoComplete="off"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
            />
          </Field>
          <Field label="Blood group" htmlFor="qa-bg">
            <Input id="qa-bg" autoComplete="off" value={blood} onChange={(e) => setBlood(e.target.value)} />
          </Field>
          <div className="flex justify-end">
            <Button
              loading={upd.isPending}
              onClick={() =>
                upd.mutate(
                  { allergies: split(allergies), conditions: split(conditions), bloodGroup: blood || null },
                  { onSuccess: () => (toast.success('Updated'), setOpen(false)), onError: toastError },
                )
              }
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
