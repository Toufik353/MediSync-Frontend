import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  ClipboardList,
  Clock,
  CreditCard,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Monitor,
  Search,
  Settings,
  UserCog,
  Users,
  Wallet,
  WifiOff,
} from 'lucide-react'
import type { Permission } from '@/shared/api/types'
import { useClinic } from '@/shared/api/queries'
import { useCan } from '@/shared/hooks/useCan'
import { env } from '@/shared/lib/env'
import { cn, fmtDate } from '@/shared/lib/utils'
import { usePrefs } from '@/shared/stores/prefs'
import { useStaffSession } from '@/shared/stores/session'
import { Button, Kbd } from '@/shared/ui/primitives'
import {
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/overlays'
import { Logo, PageSkeleton } from '@/shared/ui/domain'
import { LockScreen, lockNow, useIdleLock } from '@/features/auth/IdleLock'
import { staffLogout, useStaffBootstrap } from '@/features/auth/session'
import { DoctorSwitcher } from '@/features/staff/DoctorSwitcher'
import { PatientSearchDialog } from '@/features/patients/PatientSearchDialog'

const NAV: {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  perm?: Permission
  end?: boolean
}[] = [
  { to: '/clinic', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/clinic/reception', label: 'Reception desk', icon: ClipboardList, perm: 'queue.manage' },
  { to: '/clinic/calendar', label: 'Calendar', icon: CalendarDays, perm: 'appointment.manage' },
  { to: '/clinic/patients', label: 'Patients', icon: Users },
  { to: '/clinic/schedule', label: 'Schedules', icon: Clock, perm: 'schedule.manage' },
  { to: '/clinic/payments', label: 'Payments', icon: Wallet, perm: 'payment.read' },
  { to: '/clinic/reports', label: 'Reports', icon: BarChart3, perm: 'reports.read' },
  { to: '/clinic/staff', label: 'Staff & doctors', icon: UserCog, perm: 'staff.manage' },
  { to: '/clinic/billing', label: 'Subscription', icon: CreditCard, perm: 'billing.manage' },
  { to: '/clinic/settings', label: 'Settings', icon: Settings, perm: 'clinic.manage' },
]

export function ClinicShell() {
  const boot = useStaffBootstrap()
  const loc = useLocation()
  if (boot === 'loading')
    return (
      <div className="p-6">
        <PageSkeleton />
      </div>
    )
  if (boot === 'anonymous')
    return <Navigate to={`/auth/login?next=${encodeURIComponent(loc.pathname)}`} replace />
  return <Shell />
}

function Shell() {
  const user = useStaffSession((s) => s.user)!
  const locked = useStaffSession((s) => s.locked)
  const can = useCan()
  const loc = useLocation()
  const nav = useNavigate()
  const collapsed = usePrefs((s) => s.sidebarCollapsed)
  const toggle = usePrefs((s) => s.toggleSidebar)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const clinic = useClinic(!locked && user.role !== 'superadmin')
  const online = useOnline()
  useIdleLock(true)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    setMobileOpen(false)
  }, [loc.pathname])

  if (user.role === 'superadmin') return <Navigate to="/admin" replace />
  if (
    clinic.data &&
    !clinic.data.onboardingDone &&
    can('clinic.manage') &&
    loc.pathname !== '/clinic/onboarding'
  )
    return <Navigate to="/clinic/onboarding" replace />

  const plan = clinic.data?.plan
  const items = NAV.filter((n) => !n.perm || can(n.perm))

  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col gap-1 p-3">
      <Link to="/clinic" className="mb-4 px-2 py-1">
        <Logo className={cn(collapsed && 'md:[&_span]:hidden')} />
      </Link>
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
              isActive && 'bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary',
            )
          }
          title={n.label}
        >
          <n.icon className="size-[18px] shrink-0" />
          <span className={cn(collapsed && 'md:hidden')}>{n.label}</span>
        </NavLink>
      ))}
      <div className="mt-auto grid gap-1">
        {(env.DEV || env.VITE_USE_MOCKS) && can('dev.inbox') && (
          <a
            href="/dev/inbox"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted"
          >
            <Inbox className="size-[18px]" />
            <span className={cn(collapsed && 'md:hidden')}>Message inbox (dev)</span>
          </a>
        )}
      </div>
    </nav>
  )

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r bg-surface md:block',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        {sidebar}
      </aside>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          title="Menu"
          className="left-0 top-0 h-full max-h-none translate-x-0 translate-y-0 rounded-none sm:max-w-xs"
        >
          {sidebar}
        </DialogContent>
      </Dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-surface/95 px-3 backdrop-blur md:px-5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="hidden md:inline-flex"
            onClick={toggle}
            aria-label="Collapse sidebar"
          >
            <Menu />
          </Button>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{clinic.data?.name ?? '…'}</div>
          </div>
          <DoctorSwitcher />
          <button
            onClick={() => setSearchOpen(true)}
            className="ml-auto hidden h-9 w-72 items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground hover:border-primary/40 sm:flex"
          >
            <Search className="size-4" /> Search patients{' '}
            <span className="ml-auto">
              <Kbd>Ctrl K</Kbd>
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto sm:hidden"
            onClick={() => setSearchOpen(true)}
            aria-label="Search patients"
          >
            <Search />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                  {user.name
                    .replace('Dr. ', '')
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')}
                </span>
                <span className="hidden text-left text-xs leading-tight lg:block">
                  <span className="block font-medium text-foreground">{user.name}</span>
                  <span className="capitalize text-muted-foreground">{user.role}</span>
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => lockNow()}>
                <Lock /> Lock screen
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.open('/clinic/reception/tv', '_blank')}>
                <Monitor /> Open TV queue display
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => staffLogout().then(() => nav('/auth/login'))}>
                <LogOut /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {!online && (
          <div role="status" className="flex items-center gap-2 bg-warning px-4 py-1.5 text-sm text-white">
            <WifiOff className="size-4" /> You are offline. Changes will fail until the connection is back.
          </div>
        )}
        {plan && plan.status !== 'active' && (
          <div
            role="status"
            className={cn(
              'flex flex-wrap items-center gap-2 px-4 py-1.5 text-sm',
              plan.status === 'trialing' ? 'bg-info-soft text-info' : 'bg-danger-soft text-danger',
            )}
          >
            <AlertTriangle className="size-4" />
            {plan.status === 'trialing' &&
              `Free trial ends on ${plan.trialEndsAt ? fmtDate(plan.trialEndsAt) : 'soon'}.`}
            {plan.status === 'payment_failed' &&
              'Your last subscription payment failed. Update payment to avoid read-only mode.'}
            {plan.status === 'read_only' &&
              'Read-only mode: records can be viewed, but nothing can be changed until the subscription is renewed.'}
            {can('billing.manage') && (
              <Link to="/clinic/billing" className="font-medium underline">
                {plan.status === 'trialing' ? 'Choose a plan' : 'Fix billing'}
              </Link>
            )}
          </div>
        )}

        <main className="min-w-0 flex-1 p-3 md:p-5">
          {/* Each page fades in on navigation. */}
          <div key={loc.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>

      <PatientSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      {locked && <LockScreen />}
    </div>
  )
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}
