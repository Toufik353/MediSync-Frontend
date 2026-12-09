import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  CalendarCheck,
  Check,
  ClipboardList,
  MessageCircle,
  Pill,
  ShieldCheck,
  Users,
  Video,
  ChevronDown,
  Link2,
  Camera,
  DoorOpen,
  FileCheck2,
  KeyRound,
  Lock,
  Server,
  EyeOff,
  History,
  Smartphone,
} from 'lucide-react'
import { ApiError, toastError } from '@/shared/api/client'
import { formatMoney } from '@/shared/lib/utils'
import { Button, Card, Field, Input } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { Logo } from '@/shared/ui/domain'
import { authApi, usePageTitle } from '@/features/auth/session'
import { passwordSchema } from '@/pages/auth/ResetPage'

const FEATURES = [
  {
    icon: <CalendarCheck />,
    title: 'Online booking',
    body: 'Patients book and pay from a link on WhatsApp or Google Maps. No double bookings.',
  },
  {
    icon: <Users />,
    title: 'Reception queue',
    body: 'Walk-ins, check-ins and tokens on one board, with a TV display for the waiting room.',
  },
  {
    icon: <Pill />,
    title: 'Prescriptions in seconds',
    body: 'Type "1-0-1 x 5d" and it fills in. Favourites, templates and allergy warnings built in.',
  },
  {
    icon: <Video />,
    title: 'Video consultations',
    body: 'Works on any phone browser. Waiting room, chat and report sharing included.',
  },
  {
    icon: <MessageCircle />,
    title: 'WhatsApp reminders',
    body: 'Confirmations, reminders and prescriptions go out automatically. Fewer no-shows.',
  },
  {
    icon: <ShieldCheck />,
    title: 'Private by design',
    body: 'Two-factor sign-in for doctors, role-based access, data stored in India.',
  },
]
const VIDEO_STEPS = [
  {
    icon: <Link2 />,
    title: 'Patient books a video slot',
    body: 'They pay online and give telemedicine consent. The join link arrives on WhatsApp.',
  },
  {
    icon: <Camera />,
    title: 'A quick device check',
    body: '15 minutes before, the link opens a camera, mic, speaker and network check with help for their browser.',
  },
  {
    icon: <DoorOpen />,
    title: 'Waiting room, then admit',
    body: 'The patient waits with a self-preview. You see them arrive and admit them when you are ready.',
  },
  {
    icon: <FileCheck2 />,
    title: 'Consult, write, send',
    body: 'Notes and prescription sit beside the video. Chat and report sharing are built in. Finish sends the Rx on WhatsApp.',
  },
]
const SECURITY = [
  {
    icon: <KeyRound />,
    title: 'Two-factor sign-in',
    body: 'Required for doctors and admins, with backup codes.',
  },
  {
    icon: <Users />,
    title: 'Role-based access',
    body: 'Reception sees the queue and masked phone numbers, never clinical notes.',
  },
  {
    icon: <Lock />,
    title: 'Encrypted everywhere',
    body: 'TLS in transit and encryption at rest. Files use short-lived download links.',
  },
  {
    icon: <Server />,
    title: 'Data stays in India',
    body: 'Hosted in an Indian region, handled under the DPDP Act.',
  },
  {
    icon: <EyeOff />,
    title: 'Nothing leaks from the browser',
    body: 'No patient names in page titles or links, auto-lock after 15 minutes idle.',
  },
  { icon: <History />, title: 'Audit trail', body: 'Every view and change of a patient record is logged.' },
]
const PRICES = [
  {
    name: 'Solo',
    price: 99900,
    who: 'One doctor',
    features: ['Booking & reminders', 'Prescriptions & records', 'Video consultations'],
  },
  {
    name: 'Clinic',
    price: 249900,
    who: 'Up to 5 doctors',
    features: ['Everything in Solo', 'Reception queue & TV', 'Reports'],
    popular: true,
  },
  {
    name: 'Multi-clinic',
    price: 599900,
    who: 'Up to 15 doctors',
    features: ['Everything in Clinic', 'Priority support', 'AI dictation'],
  },
]
const FAQ = [
  [
    'Do patients need to install an app?',
    'No. Booking, the patient account and video calls all work in the phone browser.',
  ],
  [
    'Is it compliant with Indian rules?',
    'Video consultations follow the Telemedicine Practice Guidelines (consent, records), and patient data handling follows the DPDP Act.',
  ],
  ['Can I move my existing patients?', 'Yes. Send us a spreadsheet and we import it during onboarding.'],
  [
    'What happens after the trial?',
    'You choose a plan. If you don’t, your data stays safe and read-only until you do.',
  ],
]

/** FE-001/035: marketing page with pricing, FAQ, demo request and clinic signup. */
export function LandingPage() {
  usePageTitle('Clinic software for doctors')
  const [signup, setSignup] = useState(false)
  const [demo, setDemo] = useState(false)
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Logo />
          <nav className="ml-6 hidden gap-5 text-sm text-muted-foreground md:flex">
            <a href="#features">Features</a>
            <a href="#video">Video consults</a>
            <a href="#security">Security</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" asChild>
              <Link to="/auth/login">Sign in</Link>
            </Button>
            <Button onClick={() => setSignup(true)}>Start free trial</Button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2">
        <div className="grid gap-5">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
            Run your clinic from one calm screen.
          </h1>
          <p className="text-lg text-muted-foreground">
            Appointments, the reception queue, prescriptions and video consultations, built for Indian clinics
            and the way your patients use their phones.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={() => setSignup(true)}>
              Start 14-day free trial
            </Button>
            <Button size="lg" variant="outline" onClick={() => setDemo(true)}>
              Book a demo
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">No card needed. Set up in 15 minutes.</p>
        </div>
        <Card className="grid gap-3 p-5">
          <div className="text-sm font-medium">Try it now with demo data</div>
          <DemoLink
            to="/auth/login"
            title="Clinic dashboard"
            body="Sign in as reception, doctor or admin (one-click demo buttons)."
            icon={<ClipboardList />}
          />
          <DemoLink
            to="/c/sunrise"
            title="Patient booking page"
            body="Book an appointment at Sunrise Family Clinic as a patient."
            icon={<CalendarCheck />}
          />
          <DemoLink
            to="/me"
            title="Patient account"
            body="Prescriptions, reports and video calls for patients."
            icon={<Users />}
          />
          <DemoLink
            to="/dev/inbox"
            title="Message inbox"
            body="See the WhatsApp, SMS and email messages the demo sends, including OTPs (admin sign-in)."
            icon={<MessageCircle />}
          />
        </Card>
      </section>

      <section id="features" className="border-t bg-surface py-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-4">
          <h2 className="text-2xl font-semibold">Everything a clinic needs, nothing it doesn’t</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="grid gap-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary [&_svg]:size-5">
                  {f.icon}
                </span>
                <h3 className="font-medium">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="video" className="py-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-4">
          <div className="grid gap-2">
            <h2 className="text-2xl font-semibold">How a video consultation works</h2>
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <Smartphone className="size-4" /> No app to install. It runs in the phone’s browser, on iPhone
              and Android.
            </p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VIDEO_STEPS.map((st, i) => (
              <li
                key={st.title}
                className="relative grid content-start gap-2 rounded-xl border bg-surface p-5 shadow-xs"
              >
                <span className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span className="text-primary [&_svg]:size-5">{st.icon}</span>
                </span>
                <h3 className="font-medium">{st.title}</h3>
                <p className="text-sm text-muted-foreground">{st.body}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">
            Weak network? Patients can switch to audio only, and the call reconnects by itself after a short
            drop.
          </p>
        </div>
      </section>

      <section id="security" className="border-t bg-surface py-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-4">
          <div className="grid gap-2">
            <h2 className="flex items-center gap-2 text-2xl font-semibold">
              <ShieldCheck className="size-6 text-primary" /> Built for patient privacy
            </h2>
            <p className="text-muted-foreground">
              Health data deserves more than a password. These protections are on for every clinic, on every
              plan.
            </p>
          </div>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECURITY.map((f) => (
              <div key={f.title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary [&_svg]:size-4.5">
                  {f.icon}
                </span>
                <div className="grid gap-1">
                  <h3 className="font-medium">{f.title}</h3>
                  <p className="text-sm text-muted-foreground">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-4">
          <div>
            <h2 className="text-2xl font-semibold">Simple pricing</h2>
            <p className="text-muted-foreground">Monthly, plus GST. Cancel any time.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {PRICES.map((p) => (
              <Card key={p.name} className={`grid gap-4 p-6 ${p.popular ? 'ring-2 ring-primary' : ''}`}>
                <div>
                  <div className="flex items-center gap-2 font-medium">
                    {p.name}{' '}
                    {p.popular && (
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">
                        Most popular
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">{p.who}</div>
                </div>
                <div className="text-3xl font-semibold">
                  {formatMoney(p.price)}
                  <span className="text-sm font-normal text-muted-foreground"> / month</span>
                </div>
                <ul className="grid gap-1.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="size-4 text-success" /> {f}
                    </li>
                  ))}
                </ul>
                <Button variant={p.popular ? 'default' : 'outline'} onClick={() => setSignup(true)}>
                  Start free trial
                </Button>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="border-t bg-surface py-16">
        <div className="mx-auto grid max-w-3xl gap-3 px-4">
          <h2 className="mb-2 text-2xl font-semibold">Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-lg border bg-background p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                {q} <ChevronDown className="size-4 transition group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} MediSync · Made for clinics in India
      </footer>

      <SignupDialog open={signup} onOpenChange={setSignup} />
      <DemoDialog open={demo} onOpenChange={setDemo} />
    </div>
  )
}

function DemoLink({
  to,
  title,
  body,
  icon,
}: {
  to: string
  title: string
  body: string
  icon: React.ReactNode
}) {
  return (
    <Link to={to} className="flex gap-3 rounded-lg border p-3 hover:bg-muted">
      <span className="text-primary [&_svg]:size-5">{icon}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{body}</span>
      </span>
    </Link>
  )
}

const signupSchema = z
  .object({
    clinicName: z.string().trim().min(3, 'Enter your clinic name'),
    name: z.string().trim().min(2, 'Enter your name'),
    email: z.email('Enter a valid email'),
    phone: z.string().refine((v) => v.replace(/\D/g, '').length >= 10, 'Enter a 10-digit mobile number'),
    city: z.string().trim().min(2, 'Enter your city'),
  })
  .and(passwordSchema)
type Signup = z.infer<typeof signupSchema>

function SignupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const f = useForm<Signup>({ resolver: zodResolver(signupSchema) })
  const e = f.formState.errors as Partial<Record<string, { message?: string }>>
  const submit = f.handleSubmit(async (v) => {
    try {
      const r = await authApi.signup({
        clinicName: v.clinicName,
        name: v.name,
        email: v.email,
        password: v.password,
        phone: v.phone,
        city: v.city,
      })
      toast.success('Clinic created. Now secure your account with two-factor sign-in.')
      nav('/auth/2fa/setup', { state: { challengeId: r.challengeId, next: '/clinic/onboarding' } })
    } catch (err) {
      if (err instanceof ApiError && err.fields?.email) f.setError('email', { message: err.fields.email })
      else toastError(err)
    }
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Start your free trial" description="14 days, all features, no card needed.">
        <form className="grid gap-3" onSubmit={submit} noValidate>
          <Field label="Clinic name" error={e.clinicName?.message}>
            <Input {...f.register('clinicName')} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Your name" error={e.name?.message}>
              <Input {...f.register('name')} autoComplete="name" />
            </Field>
            <Field label="City" error={e.city?.message}>
              <Input {...f.register('city')} />
            </Field>
          </div>
          <Field label="Work email" error={e.email?.message}>
            <Input type="email" {...f.register('email')} autoComplete="email" />
          </Field>
          <Field label="Mobile" error={e.phone?.message}>
            <Input {...f.register('phone')} inputMode="tel" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Password" error={e.password?.message} hint="10+ characters, a capital and a number">
              <Input type="password" {...f.register('password')} autoComplete="new-password" />
            </Field>
            <Field label="Confirm password" error={e.confirm?.message}>
              <Input type="password" {...f.register('confirm')} autoComplete="new-password" />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            By continuing you agree to the Terms and the Privacy Policy.
          </p>
          <Button type="submit" loading={f.formState.isSubmitting}>
            Create clinic
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [sent, setSent] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(o) => (onOpenChange(o), !o && setSent(false))}>
      <DialogContent title="Book a demo" description="A 20-minute walkthrough with our team.">
        {sent ? (
          <p className="text-sm">Thanks! We will call you within one working day to fix a time.</p>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(ev) => {
              ev.preventDefault()
              setSent(true)
            }}
          >
            <Field label="Name">
              <Input required minLength={2} />
            </Field>
            <Field label="Mobile">
              <Input required inputMode="tel" pattern="[0-9+ ]{10,}" />
            </Field>
            <Field label="Clinic and city">
              <Input required />
            </Field>
            <Button type="submit">Request a call</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
