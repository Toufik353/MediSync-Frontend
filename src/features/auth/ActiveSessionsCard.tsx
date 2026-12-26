import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Laptop, LogOut, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, friendlyMessage, toastError } from '@/shared/api/client'
import { fmtDateTime } from '@/shared/lib/utils'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/shared/ui/primitives'
import { EmptyState, ErrorState } from '@/shared/ui/domain'
import { useNavigate } from 'react-router'
import { useStaffSession } from '@/shared/stores/session'
import { purgeSensitiveCache } from '@/app/queryClient'

export interface ActiveSession {
  id: string
  userAgent: string | null
  ip: string | null
  createdAt: string
  lastUsedAt: string
  expiresAt: string
  current: boolean
}

function summarizeDevice(userAgent: string | null): string {
  if (!userAgent) return 'Browser session'
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Chrome\//.test(userAgent)
      ? 'Chrome'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'Browser'
  const os = /Mac OS X|Macintosh/.test(userAgent)
    ? 'macOS'
    : /Windows/.test(userAgent)
      ? 'Windows'
      : /Android/.test(userAgent)
        ? 'Android'
        : /iPhone|iPad/.test(userAgent)
          ? 'iOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : ''
  return os ? `${browser} on ${os}` : browser
}

/** Lists and revokes the current staff user's active sessions (BE-007). */
export function ActiveSessionsCard() {
  const qc = useQueryClient()
  const nav = useNavigate()
  const sessions = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: () => api<{ sessions: ActiveSession[] }>('/auth/sessions'),
  })

  const revokeOne = useMutation({
    mutationFn: async (session: ActiveSession) => {
      await api(`/auth/sessions/${session.id}`, { method: 'DELETE' })
      return session
    },
    onSuccess: (session) => {
      if (session.current) {
        useStaffSession.getState().clearStaff()
        purgeSensitiveCache()
        nav('/auth/login', { replace: true })
        return
      }
      toast.success('Session revoked')
      void qc.invalidateQueries({ queryKey: ['auth', 'sessions'] })
    },
    onError: toastError,
  })

  const revokeAll = useMutation({
    mutationFn: () => api('/auth/sessions', { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Signed out of all devices')
      useStaffSession.getState().clearStaff()
      purgeSensitiveCache()
      nav('/auth/login', { replace: true })
    },
    onError: toastError,
  })

  const list = sessions.data?.sessions ?? []

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Active sessions</CardTitle>
          <CardDescription>
            Devices currently signed in to your account. Staff sessions expire after 12 hours.
          </CardDescription>
        </div>
        {list.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            loading={revokeAll.isPending}
            onClick={() => revokeAll.mutate()}
          >
            <LogOut /> Sign out all devices
          </Button>
        )}
      </CardHeader>
      <CardContent className="grid gap-2">
        {sessions.isLoading ? (
          <Skeleton className="h-20" />
        ) : sessions.error ? (
          <ErrorState message={friendlyMessage(sessions.error)} onRetry={() => sessions.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState icon={<Laptop />} title="No active sessions" />
        ) : (
          list.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center gap-3 rounded-md border bg-background px-3 py-2.5 text-sm"
            >
              <Laptop className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  <span>{summarizeDevice(s.userAgent)}</span>
                  {s.current && <Badge variant="success">This device</Badge>}
                </div>
                <div className="text-xs text-muted-foreground">
                  {s.ip ? `${s.ip} · ` : ''}Last active {fmtDateTime(s.lastUsedAt)} · Expires{' '}
                  {fmtDateTime(s.expiresAt)}
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                loading={revokeOne.isPending && revokeOne.variables?.id === s.id}
                onClick={() => revokeOne.mutate(s)}
              >
                <Trash2 /> {s.current ? 'Sign out' : 'Revoke'}
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
