import { useState } from 'react'
import { Link } from 'react-router'
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ClipboardList,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react'
import { formatMoney } from '@/shared/lib/utils'
import { Button, Card } from '@/shared/ui/primitives'
import { Logo } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { FAQ, FEATURES, PRICES, SECURITY, VIDEO_STEPS } from './landingData'
import { DemoDialog, SignupDialog } from './LandingDialogs'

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
