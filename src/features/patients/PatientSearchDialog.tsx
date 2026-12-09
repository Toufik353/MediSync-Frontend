import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Command } from 'cmdk'
import { usePatients } from '@/shared/api/queries'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { PatientBadge } from '@/shared/ui/domain'

export function PatientSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const nav = useNavigate()
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250)
    return () => clearTimeout(t)
  }, [q])
  const res = usePatients(debounced, 1, 8)
  return (
    <Dialog open={open} onOpenChange={(o) => (onOpenChange(o), o || setQ(''))}>
      <DialogContent
        title="Search patients"
        className="p-0 [&>div:first-child]:px-4 [&>div:first-child]:pt-4"
      >
        <Command shouldFilter={false} className="px-2 pb-2">
          <Command.Input
            value={q}
            onValueChange={setQ}
            placeholder="Name or phone number…"
            autoComplete="off"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-primary"
          />
          <Command.List className="mt-2 max-h-80 overflow-y-auto">
            <Command.Empty className="p-4 text-center text-sm text-muted-foreground">
              {res.isFetching ? 'Searching…' : 'No patients found'}
            </Command.Empty>
            {res.data?.items.map((p) => (
              <Command.Item
                key={p.id}
                value={p.id}
                onSelect={() => {
                  onOpenChange(false)
                  setQ('')
                  nav(`/clinic/patients/${p.id}`)
                }}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 data-[selected=true]:bg-muted"
              >
                <PatientBadge
                  name={p.name}
                  ageYears={p.ageYears}
                  gender={p.gender}
                  allergies={p.allergies}
                  size="sm"
                />
                <span className="text-xs tabular-nums text-muted-foreground">{p.phone}</span>
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
