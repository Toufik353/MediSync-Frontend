import {
  CalendarCheck,
  Camera,
  DoorOpen,
  EyeOff,
  FileCheck2,
  History,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  Pill,
  Server,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react'

export const FEATURES = [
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

export const VIDEO_STEPS = [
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

export const SECURITY = [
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

export const PRICES = [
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

export const FAQ = [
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
