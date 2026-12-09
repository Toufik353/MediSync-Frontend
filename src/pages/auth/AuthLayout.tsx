import { Link, Outlet } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { Logo } from '@/shared/ui/domain'

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-primary p-10 text-white lg:flex">
        <Link to="/" className="w-fit [&_span]:text-white">
          <Logo />
        </Link>
        <div>
          <p className="text-2xl font-semibold leading-snug">Your clinic, calm and on time.</p>
          <p className="mt-2 max-w-md text-white/90">
            Appointments, queue, records, prescriptions and video visits in one place, built for Indian
            clinics.
          </p>
        </div>
        <p className="flex items-center gap-2 text-sm text-white/90">
          <ShieldCheck className="size-4" /> Two-factor sign-in and auto-lock keep patient data safe on shared
          computers.
        </p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 block w-fit lg:hidden">
            <Logo />
          </Link>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
