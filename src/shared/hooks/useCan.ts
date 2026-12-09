import { useCallback, type ReactNode } from 'react'
import type { Permission } from '@/shared/api/types'
import { useStaffSession } from '@/shared/stores/session'

/** The UI checks permissions, not role names. The backend is the real gate; this only hides what a role cannot do. */
export function useCan() {
  const perms = useStaffSession((s) => s.user?.permissions)
  return useCallback((p: Permission) => !!perms?.includes(p), [perms])
}

export function Can({
  perm,
  children,
  fallback = null,
}: {
  perm: Permission
  children: ReactNode
  fallback?: ReactNode
}) {
  const can = useCan()
  return can(perm) ? children : fallback
}
