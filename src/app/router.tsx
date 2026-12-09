import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { PageSkeleton } from '@/shared/ui/domain'
import { RouteError } from './RouteError'
import { env } from '@/shared/lib/env'

/** Every route is its own lazy bundle, so a patient opening a booking link never downloads the dashboard. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const L = (C: LazyExoticComponent<ComponentType<any>>) => (
  <Suspense
    fallback={
      <>
        {/* A slim top bar while a page's code loads; the skeleton fades in only if it takes a moment. */}
        <div
          className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-primary/15"
          role="progressbar"
          aria-label="Loading page"
        >
          <div className="h-full w-full origin-left bg-primary animate-progress" />
        </div>
        <div className="p-6 opacity-0 [animation:fade-in_200ms_ease-out_250ms_forwards]">
          <PageSkeleton />
        </div>
      </>
    }
  >
    <C />
  </Suspense>
)
const page = <T,>(f: () => Promise<T>, name: keyof T) =>
  lazy(() => f().then((m) => ({ default: m[name] as ComponentType })))

const Landing = page(() => import('@/pages/landing/LandingPage'), 'LandingPage')
const AuthLayout = page(() => import('@/pages/auth/AuthLayout'), 'AuthLayout')
const Login = page(() => import('@/pages/auth/LoginPage'), 'LoginPage')
const TwoFactor = page(() => import('@/pages/auth/TwoFactorPage'), 'TwoFactorPage')
const TwoFactorSetup = page(() => import('@/pages/auth/TwoFactorSetupPage'), 'TwoFactorSetupPage')
const Forgot = page(() => import('@/pages/auth/ForgotPage'), 'ForgotPage')
const Reset = page(() => import('@/pages/auth/ResetPage'), 'ResetPage')
const Invite = page(() => import('@/pages/auth/InvitePage'), 'InvitePage')

const ClinicShell = page(() => import('@/pages/clinic/ClinicShell'), 'ClinicShell')
const ClinicHome = page(() => import('@/pages/clinic/ClinicHome'), 'ClinicHome')
const Onboarding = page(() => import('@/pages/clinic/OnboardingPage'), 'OnboardingPage')
const Reception = page(() => import('@/pages/clinic/ReceptionPage'), 'ReceptionPage')
const ReceptionTv = page(() => import('@/pages/clinic/ReceptionTvPage'), 'ReceptionTvPage')
const Calendar = page(() => import('@/pages/clinic/CalendarPage'), 'CalendarPage')
const Schedule = page(() => import('@/pages/clinic/SchedulePage'), 'SchedulePage')
const Patients = page(() => import('@/pages/clinic/PatientsPage'), 'PatientsPage')
const PatientProfile = page(() => import('@/pages/clinic/PatientProfilePage'), 'PatientProfilePage')
const Consult = page(() => import('@/pages/clinic/ConsultPage'), 'ConsultPage')
const DoctorCall = page(() => import('@/pages/clinic/DoctorCallPage'), 'DoctorCallPage')
const Payments = page(() => import('@/pages/clinic/PaymentsPage'), 'PaymentsPage')
const Staff = page(() => import('@/pages/clinic/StaffPage'), 'StaffPage')
const Settings = page(() => import('@/pages/clinic/SettingsPage'), 'SettingsPage')
const Reports = page(() => import('@/pages/clinic/ReportsPage'), 'ReportsPage')
const Billing = page(() => import('@/pages/clinic/BillingPage'), 'BillingPage')

const Booking = page(() => import('@/pages/public/BookingPage'), 'BookingPage')
const ManageBooking = page(() => import('@/pages/public/ManageBookingPage'), 'ManageBookingPage')

const Portal = page(() => import('@/pages/portal/PortalPage'), 'PortalPage')
const PreCall = page(() => import('@/pages/call/PreCallPage'), 'PreCallPage')
const PatientCall = page(() => import('@/pages/call/PatientCallPage'), 'PatientCallPage')

const Admin = page(() => import('@/pages/admin/AdminPage'), 'AdminPage')
const Inbox = page(() => import('@/pages/dev/InboxPage'), 'InboxPage')

const errorElement = <RouteError />

export const router = createBrowserRouter([
  { path: '/', element: L(Landing), errorElement },
  {
    path: '/auth',
    element: L(AuthLayout),
    errorElement,
    children: [
      { index: true, element: <Navigate to="/auth/login" replace /> },
      { path: 'login', element: L(Login) },
      { path: '2fa', element: L(TwoFactor) },
      { path: '2fa/setup', element: L(TwoFactorSetup) },
      { path: 'forgot', element: L(Forgot) },
      { path: 'reset/:token', element: L(Reset) },
      { path: 'invite/:token', element: L(Invite) },
    ],
  },
  {
    path: '/clinic',
    element: L(ClinicShell),
    errorElement,
    children: [
      { index: true, element: L(ClinicHome), errorElement },
      { path: 'onboarding', element: L(Onboarding), errorElement },
      { path: 'reception', element: L(Reception), errorElement },
      { path: 'calendar', element: L(Calendar), errorElement },
      { path: 'schedule', element: L(Schedule), errorElement },
      { path: 'schedule/:doctorId', element: L(Schedule), errorElement },
      { path: 'patients', element: L(Patients), errorElement },
      { path: 'patients/:id', element: L(PatientProfile), errorElement },
      { path: 'consult/:appointmentId', element: L(Consult), errorElement },
      { path: 'payments', element: L(Payments), errorElement },
      { path: 'staff', element: L(Staff), errorElement },
      { path: 'settings', element: L(Settings), errorElement },
      { path: 'reports', element: L(Reports), errorElement },
      { path: 'billing', element: L(Billing), errorElement },
    ],
  },
  // Full-screen staff screens, outside the dashboard shell.
  { path: '/clinic/reception/tv', element: L(ReceptionTv), errorElement },
  { path: '/clinic/call/:appointmentId', element: L(DoctorCall), errorElement },

  { path: '/c/:slug', element: L(Booking), errorElement },
  { path: '/c/:slug/manage/:appointmentId', element: L(ManageBooking), errorElement },
  { path: '/me/*', element: L(Portal), errorElement },
  { path: '/call/:appointmentId/check', element: L(PreCall), errorElement },
  { path: '/call/:appointmentId', element: L(PatientCall), errorElement },
  { path: '/admin/*', element: L(Admin), errorElement },
  // Dev-only routes are left out of production builds.
  ...(env.DEV || env.VITE_USE_MOCKS ? [{ path: '/dev/inbox', element: L(Inbox), errorElement }] : []),
  { path: '*', element: <RouteError notFound /> },
])
