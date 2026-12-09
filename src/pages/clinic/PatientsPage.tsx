import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Search, UserPlus } from 'lucide-react'
import type { Patient } from '@/shared/api/types'
import { usePatients } from '@/shared/api/queries'
import { friendlyMessage } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { fmtDate } from '@/shared/lib/utils'
import { Button, Input } from '@/shared/ui/primitives'
import { AllergyBadges, ErrorState, MaskedPhone, PageHeader } from '@/shared/ui/domain'
import { DataTable, type PermColumn } from '@/shared/ui/DataTable'
import { usePageTitle } from '@/features/auth/session'
import { NewPatientDialog } from '@/features/patients/NewPatientDialog'

const PAGE = 10

/** FE-015: debounced server-side search (term sent in the POST body, never the URL). */
export function PatientsPage() {
  usePageTitle('Patients')
  const can = useCan()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [newOpen, setNewOpen] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(q.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [q])
  const list = usePatients(term, page, PAGE)
  const reveal = can('patient.phone.full')

  const columns = useMemo<PermColumn<Patient>[]>(
    () => [
      { header: 'Name', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
      {
        header: 'Age / sex',
        cell: ({ row }) => `${row.original.ageYears ?? '–'} · ${row.original.gender[0]!.toUpperCase()}`,
      },
      { header: 'Mobile', cell: ({ row }) => <MaskedPhone phone={row.original.phone} reveal={reveal} /> },
      {
        header: 'Allergies',
        perm: 'patient.read',
        cell: ({ row }) => <AllergyBadges allergies={row.original.allergies} />,
      },
      {
        header: 'Last visit',
        cell: ({ row }) => (row.original.lastVisitAt ? fmtDate(row.original.lastVisitAt) : '—'),
      },
    ],
    [reveal],
  )

  return (
    <div className="grid gap-3">
      <PageHeader
        title="Patients"
        actions={
          can('patient.write') && (
            <Button onClick={() => setNewOpen(true)}>
              <UserPlus /> New patient
            </Button>
          )
        }
      />
      <div className="relative max-w-md">
        <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
        <Input
          className="pl-8"
          placeholder="Search by name or mobile number"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          aria-label="Search patients"
        />
      </div>
      {list.error ? (
        <ErrorState message={friendlyMessage(list.error)} onRetry={() => list.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={list.data?.items}
          loading={list.isLoading}
          empty={term ? `No patients match "${term}".` : 'No patients yet.'}
          onRowClick={(p) => nav(`/clinic/patients/${p.id}`)}
          page={page}
          pageSize={PAGE}
          total={list.data?.total}
          onPageChange={setPage}
        />
      )}
      <NewPatientDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        onCreated={(p) => nav(`/clinic/patients/${p.id}`)}
      />
    </div>
  )
}
