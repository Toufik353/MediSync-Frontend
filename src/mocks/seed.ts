/* Dummy data only. Every name, phone and record here is invented for the demo. */
import type {
  Appointment,
  Attachment,
  Clinic,
  ClinicSettings,
  Doctor,
  Leave,
  Medicine,
  NotificationRow,
  Patient,
  Payment,
  Prescription,
  RxTemplate,
  ScheduleBlock,
  StaffUser,
  Visit,
} from '@/shared/api/types'
import { addDays, clinicDay } from '@/shared/lib/utils'

export interface DbUser extends StaffUser {
  password: string
  totpSecret?: string | null
  backupCodes?: string[]
  inviteToken?: string | null
}

export interface DbSession {
  token: string
  refresh?: string
  kind: 'staff' | 'patient'
  userId?: string
  phone?: string
  clinicId?: string
  exp: number
}

export interface Hold {
  id: string
  clinicId: string
  doctorId: string
  start: string
  end: string
  type: 'clinic' | 'video'
  expiresAt: number
}

export interface Order {
  id: string
  appointmentId: string
  amount: number
  status: 'created' | 'paid' | 'failed'
}

export interface Db {
  version: number
  clinics: Clinic[]
  users: DbUser[]
  doctors: Doctor[]
  schedules: Record<string, ScheduleBlock[]>
  leaves: Leave[]
  patients: Patient[]
  appointments: Appointment[]
  visits: Visit[]
  prescriptions: Prescription[]
  attachments: Attachment[]
  payments: Payment[]
  notifications: NotificationRow[]
  medicines: Medicine[]
  templates: RxTemplate[]
  sessions: DbSession[]
  challenges: { id: string; userId: string; exp: number }[]
  otps: { phone: string; code: string; exp: number; attempts: number }[]
  holds: Hold[]
  orders: Order[]
  resetTokens: { token: string; userId: string; exp: number }[]
  callStats: {
    clinicId: string
    appointmentId: string
    rttMs: number
    reconnects: number
    ok: boolean
    at: string
  }[]
  counters: Record<string, number>
}

export const DB_VERSION = 3
export const DEMO_PASSWORD = 'Demo@1234'
export const DEMO_TOTP = '123456'

export const defaultSettings = (): ClinicSettings => ({
  reminder24h: true,
  reminder1h: true,
  followUpReminder: true,
  cancellationWindowHours: 4,
  refundPercentInsideWindow: 50,
  refundPercentOutsideWindow: 100,
  flags: { aiDictation: true, tvMode: true },
})

export const defaultWeek = (slotMinutes = 15): ScheduleBlock[] => {
  const blocks: ScheduleBlock[] = []
  for (let wd = 1; wd <= 6; wd++) {
    blocks.push({ id: `b${wd}a`, weekday: wd, start: '09:00', end: '14:00', mode: 'both', slotMinutes })
    blocks.push({ id: `b${wd}b`, weekday: wd, start: '16:00', end: '22:00', mode: 'both', slotMinutes })
  }
  blocks.push({ id: 'b0a', weekday: 0, start: '10:00', end: '14:00', mode: 'both', slotMinutes })
  blocks.push({ id: 'b0b', weekday: 0, start: '17:00', end: '21:00', mode: 'video', slotMinutes })
  return blocks
}

const MEDICINES: [string, string, string, boolean?][] = [
  ['Paracetamol', '650 mg', 'Tablet', true],
  ['Paracetamol', '500 mg', 'Tablet'],
  ['Amoxicillin', '500 mg', 'Capsule', true],
  ['Amoxicillin + Clavulanic acid', '625 mg', 'Tablet', true],
  ['Azithromycin', '500 mg', 'Tablet', true],
  ['Cetirizine', '10 mg', 'Tablet', true],
  ['Levocetirizine', '5 mg', 'Tablet'],
  ['Montelukast + Levocetirizine', '10/5 mg', 'Tablet'],
  ['Pantoprazole', '40 mg', 'Tablet', true],
  ['Omeprazole', '20 mg', 'Capsule'],
  ['Domperidone', '10 mg', 'Tablet'],
  ['Ondansetron', '4 mg', 'Tablet'],
  ['Ibuprofen', '400 mg', 'Tablet'],
  ['Diclofenac', '50 mg', 'Tablet'],
  ['Metformin', '500 mg', 'Tablet', true],
  ['Metformin SR', '1000 mg', 'Tablet'],
  ['Glimepiride', '1 mg', 'Tablet'],
  ['Amlodipine', '5 mg', 'Tablet', true],
  ['Telmisartan', '40 mg', 'Tablet', true],
  ['Atorvastatin', '10 mg', 'Tablet'],
  ['Rosuvastatin', '10 mg', 'Tablet'],
  ['Losartan', '50 mg', 'Tablet'],
  ['Salbutamol inhaler', '100 mcg', 'Inhaler'],
  ['Budesonide inhaler', '200 mcg', 'Inhaler'],
  ['ORS', '21 g', 'Sachet', true],
  ['Zinc', '20 mg', 'Tablet'],
  ['Vitamin D3', '60000 IU', 'Capsule'],
  ['Calcium + Vitamin D3', '500 mg', 'Tablet'],
  ['Iron + Folic acid', '100 mg', 'Tablet'],
  ['Dextromethorphan syrup', '10 mg/5 ml', 'Syrup'],
  ['Ambroxol syrup', '15 mg/5 ml', 'Syrup'],
  ['Paracetamol syrup', '250 mg/5 ml', 'Syrup'],
  ['Cefixime', '200 mg', 'Tablet'],
  ['Doxycycline', '100 mg', 'Capsule'],
  ['Metronidazole', '400 mg', 'Tablet'],
  ['Fluconazole', '150 mg', 'Tablet'],
  ['Clotrimazole cream', '1%', 'Cream'],
  ['Mupirocin ointment', '2%', 'Ointment'],
  ['Prednisolone', '10 mg', 'Tablet'],
  ['Thyroxine', '50 mcg', 'Tablet'],
]

const PATIENTS: [string, string, string | null, 'male' | 'female', string | null, string[], string[]][] = [
  ['Meera Iyer', '+919800000001', '1988-04-12', 'female', 'B+', ['Penicillin'], ['Hypothyroidism']],
  ['Aarav Iyer', '+919800000001', '2017-09-03', 'male', 'B+', [], ['Asthma']],
  ['Rohan Gupta', '+919800000002', '1975-01-22', 'male', 'O+', [], ['Type 2 diabetes', 'Hypertension']],
  ['Sneha Kulkarni', '+919800000003', '1995-07-30', 'female', 'A+', ['Sulfa drugs'], []],
  ['Imran Shaikh', '+919800000004', '1982-11-05', 'male', 'AB+', [], ['Hypertension']],
  ['Lakshmi Narayanan', '+919800000005', '1958-02-14', 'female', 'O-', ['Aspirin'], ['Osteoarthritis']],
  ['Karan Malhotra', '+919800000006', '2001-12-19', 'male', 'B-', [], []],
  ['Fatima Khan', '+919800000007', '1990-06-08', 'female', 'A-', [], ['PCOS']],
  ['Arjun Reddy', '+919800000008', '1969-03-27', 'male', 'O+', ['Ibuprofen'], ['Type 2 diabetes']],
  ['Pooja Singh', '+919800000009', '1999-10-11', 'female', 'B+', [], []],
  ['Thomas Mathew', '+919800000010', '1948-08-01', 'male', 'A+', [], ['COPD', 'Hypertension']],
  ['Ishita Bose', '+919800000011', '2012-05-25', 'female', 'O+', ['Peanuts'], []],
]

let n = 0
const id = (p: string) => `${p}_${(++n).toString(36)}${Math.random().toString(36).slice(2, 6)}`

function roundTo(date: Date, minutes: number) {
  const ms = minutes * 60_000
  return new Date(Math.floor(date.getTime() / ms) * ms)
}

export function createSeed(): Db {
  n = 0
  const now = new Date()
  const today = clinicDay(now)
  const clinicId = 'cln_sunrise'
  const createdAt = new Date(now.getTime() - 120 * 86400_000).toISOString()

  const clinic: Clinic = {
    id: clinicId,
    slug: 'sunrise',
    name: 'Sunrise Family Clinic',
    phone: '+918040000000',
    email: 'hello@sunrise.example',
    address: '12, 4th Cross, Indiranagar',
    city: 'Bengaluru',
    about: 'Family medicine and child care. Walk-ins welcome; online and video consultations available.',
    letterheadNote: 'Mon–Sat 9 AM–2 PM, 4 PM–10 PM · Sun 10 AM–2 PM',
    onboardingStep: 6,
    onboardingDone: true,
    plan: {
      plan: 'clinic',
      status: 'active',
      renewsAt: addDays(today, 22),
      doctorLimit: 5,
      trialEndsAt: null,
    },
    settings: defaultSettings(),
    createdAt,
  }

  const doctors: Doctor[] = [
    {
      id: 'doc_rao',
      clinicId,
      userId: 'usr_doctor',
      name: 'Dr. Ananya Rao',
      specialty: 'General Physician',
      qualification: 'MBBS, MD (Internal Medicine)',
      registrationNo: 'KMC 84512',
      feeClinic: 50000,
      feeVideo: 40000,
      slotMinutes: 15,
      bio: '12 years in family medicine. Diabetes, hypertension, fevers and infections.',
      active: true,
      color: '#0f766e',
    },
    {
      id: 'doc_mehta',
      clinicId,
      userId: 'usr_doctor2',
      name: 'Dr. Vikram Mehta',
      specialty: 'Paediatrician',
      qualification: 'MBBS, DCH',
      registrationNo: 'KMC 90233',
      feeClinic: 60000,
      feeVideo: 50000,
      slotMinutes: 15,
      bio: 'Child health, vaccinations and growth checks.',
      active: true,
      color: '#7c3aed',
    },
  ]

  const perms = {
    admin: [
      'clinic.manage',
      'staff.manage',
      'schedule.manage',
      'appointment.manage',
      'queue.manage',
      'patient.read',
      'patient.write',
      'patient.phone.full',
      'payment.read',
      'payment.refund',
      'reports.read',
      'billing.manage',
      'dev.inbox',
    ],
    doctor: [
      'schedule.manage',
      'appointment.manage',
      'queue.manage',
      'patient.read',
      'patient.write',
      'patient.phone.full',
      'visit.write',
      'prescription.write',
      'payment.read',
    ],
    receptionist: [
      'appointment.manage',
      'queue.manage',
      'patient.read.limited',
      'patient.write',
      'payment.read',
    ],
    superadmin: ['platform.admin', 'dev.inbox'],
  } as const

  const users: DbUser[] = [
    {
      id: 'usr_admin',
      clinicId,
      name: 'Priya Sharma',
      email: 'admin@sunrise.example',
      role: 'admin',
      twoFactorEnabled: true,
      totpSecret: 'DEMOSECRET',
      status: 'active',
      permissions: [...perms.admin],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_doctor',
      clinicId,
      name: 'Dr. Ananya Rao',
      email: 'doctor@sunrise.example',
      role: 'doctor',
      doctorId: 'doc_rao',
      twoFactorEnabled: false,
      status: 'active',
      permissions: [...perms.doctor],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_doctor2',
      clinicId,
      name: 'Dr. Vikram Mehta',
      email: 'mehta@sunrise.example',
      role: 'doctor',
      doctorId: 'doc_mehta',
      twoFactorEnabled: true,
      totpSecret: 'DEMOSECRET',
      status: 'active',
      permissions: [...perms.doctor],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_reception',
      clinicId,
      name: 'Rahul Verma',
      email: 'reception@sunrise.example',
      role: 'receptionist',
      twoFactorEnabled: false,
      status: 'active',
      permissions: [...perms.receptionist],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_super',
      clinicId: null,
      name: 'Platform Support',
      email: 'support@medisync.example',
      role: 'superadmin',
      twoFactorEnabled: true,
      totpSecret: 'DEMOSECRET',
      status: 'active',
      permissions: [...perms.superadmin],
      password: DEMO_PASSWORD,
    },
  ]

  const patients: Patient[] = PATIENTS.map(
    ([name, phone, dob, gender, bloodGroup, allergies, conditions], i) => ({
      id: `pat_${i + 1}`,
      clinicId,
      name,
      phone,
      dob,
      ageYears: null,
      gender,
      bloodGroup,
      allergies,
      conditions,
      email: null,
      createdAt,
      lastVisitAt: null,
    }),
  )

  const medicines: Medicine[] = MEDICINES.map(([name, strength, form, favourite], i) => ({
    id: `med_${i + 1}`,
    name,
    strength,
    form,
    favourite: !!favourite,
  }))

  const appointments: Appointment[] = []
  const visits: Visit[] = []
  const prescriptions: Prescription[] = []
  const payments: Payment[] = []
  const counters: Record<string, number> = {}

  // Past visits (history) for a richer patient timeline.
  const history: [number, string, number, string, string[], [string, string, string, number][]][] = [
    // patientIdx, doctorId, daysAgo, complaint, diagnosis, items [medicine, dose, timing, days]
    [
      0,
      'doc_rao',
      90,
      'Fatigue, weight gain',
      ['Hypothyroidism'],
      [['Thyroxine 50 mcg', '1-0-0', 'empty_stomach', 90]],
    ],
    [
      0,
      'doc_rao',
      21,
      'Fever and sore throat for 2 days',
      ['Acute pharyngitis'],
      [
        ['Paracetamol 650 mg', '1-1-1', 'after_food', 3],
        ['Azithromycin 500 mg', '1-0-0', 'after_food', 3],
      ],
    ],
    [
      1,
      'doc_mehta',
      35,
      'Wheezing at night',
      ['Asthma, mild persistent'],
      [['Budesonide inhaler 200 mcg', '1-0-1', 'any', 30]],
    ],
    [
      2,
      'doc_rao',
      60,
      'Routine diabetes review',
      ['Type 2 diabetes', 'Hypertension'],
      [
        ['Metformin 500 mg', '1-0-1', 'after_food', 60],
        ['Telmisartan 40 mg', '1-0-0', 'after_food', 60],
      ],
    ],
    [
      2,
      'doc_rao',
      14,
      'High sugar readings',
      ['Type 2 diabetes, uncontrolled'],
      [
        ['Metformin SR 1000 mg', '1-0-1', 'after_food', 30],
        ['Glimepiride 1 mg', '1-0-0', 'before_food', 30],
      ],
    ],
    [
      4,
      'doc_rao',
      30,
      'Headache, BP check',
      ['Hypertension'],
      [['Amlodipine 5 mg', '1-0-0', 'after_food', 30]],
    ],
    [
      5,
      'doc_rao',
      45,
      'Knee pain',
      ['Osteoarthritis knee'],
      [
        ['Paracetamol 650 mg', '1-0-1', 'after_food', 10],
        ['Calcium + Vitamin D3 500 mg', '0-1-0', 'after_food', 30],
      ],
    ],
    [
      8,
      'doc_rao',
      10,
      'Cough and cold',
      ['Upper respiratory infection'],
      [
        ['Levocetirizine 5 mg', '0-0-1', 'after_food', 5],
        ['Ambroxol syrup 15 mg/5 ml', '1-1-1', 'after_food', 5],
      ],
    ],
    [
      10,
      'doc_rao',
      7,
      'Breathlessness on exertion',
      ['COPD exacerbation'],
      [
        ['Salbutamol inhaler 100 mcg', 'SOS', 'any', 15],
        ['Prednisolone 10 mg', '1-0-0', 'after_food', 5],
      ],
    ],
  ]

  history.forEach(([pi, doctorId, daysAgo, complaint, dx, items], hi) => {
    const p = patients[pi]!
    const doc = doctors.find((d) => d.id === doctorId)!
    const start = new Date(
      `${addDays(today, -daysAgo)}T10:${String((hi % 4) * 15).padStart(2, '0')}:00+05:30`,
    )
    const apptId = `apt_h${hi}`
    const visitId = `vis_h${hi}`
    const rxId = `rx_h${hi}`
    appointments.push({
      id: apptId,
      clinicId,
      doctorId,
      patientId: p.id,
      start: start.toISOString(),
      end: new Date(start.getTime() + 15 * 60_000).toISOString(),
      type: hi % 3 === 0 ? 'video' : 'clinic',
      status: 'completed',
      source: hi % 2 ? 'online' : 'walk_in',
      token: (hi % 5) + 1,
      paymentStatus: 'paid',
      fee: doc.feeClinic,
      visitId,
      createdAt: start.toISOString(),
    })
    const w = 55 + ((hi * 7) % 30)
    visits.push({
      id: visitId,
      clinicId,
      appointmentId: apptId,
      patientId: p.id,
      doctorId,
      date: start.toISOString(),
      vitals: {
        bpSystolic: 118 + ((hi * 9) % 30),
        bpDiastolic: 76 + ((hi * 5) % 14),
        pulse: 72 + ((hi * 3) % 18),
        tempC: complaint.includes('Fever') ? 38.6 : 36.8,
        spo2: complaint.includes('Breath') ? 93 : 98,
        weightKg: pi === 1 ? 24 : w,
        heightCm: pi === 1 ? 122 : 160 + ((hi * 3) % 20),
      },
      complaints: complaint,
      examination: 'General condition stable. Chest clear on auscultation.',
      diagnosis: dx,
      notes: '',
      status: 'finalised',
      followUpDate: null,
      updatedAt: start.toISOString(),
    })
    prescriptions.push({
      id: rxId,
      clinicId,
      visitId,
      patientId: p.id,
      doctorId,
      version: 1,
      status: 'final',
      items: items.map(([medicine, dose, timing, days], j) => ({
        id: `${rxId}_${j}`,
        medicine,
        dose,
        timing: timing as Prescription['items'][number]['timing'],
        days,
      })),
      advice: 'Drink plenty of water. Return if symptoms worsen.',
      followUpDate: null,
      createdAt: start.toISOString(),
      finalisedAt: start.toISOString(),
      sentVia: [{ channel: 'whatsapp', status: 'delivered', at: start.toISOString() }],
    })
    payments.push({
      id: `pay_h${hi}`,
      clinicId,
      appointmentId: apptId,
      patientId: p.id,
      amount: doc.feeClinic,
      method: hi % 2 ? 'upi' : 'cash',
      status: 'captured',
      refundStatus: 'none',
      refundedAmount: 0,
      gatewayRef: hi % 2 ? `pay_TEST${1000 + hi}` : undefined,
      createdAt: start.toISOString(),
    })
    p.lastVisitAt = start.toISOString()
  })

  // Today's day, placed around "now" so the queue looks alive whenever the demo is opened.
  const base = roundTo(now, 15)
  counters[`token:${clinicId}:${today}:doc_rao`] = 0
  counters[`token:${clinicId}:${today}:doc_mehta`] = 0
  const nextToken = (doctorId: string) => {
    const k = `token:${clinicId}:${today}:${doctorId}`
    counters[k] = (counters[k] ?? 0) + 1
    return counters[k]!
  }
  const todayPlan: [
    number,
    string,
    number,
    Appointment['status'],
    Appointment['type'],
    Appointment['source'],
  ][] = [
    // patientIdx, doctor, minutesFromNow, status, type, source
    [3, 'doc_rao', -75, 'completed', 'clinic', 'online'],
    [6, 'doc_rao', -60, 'completed', 'clinic', 'walk_in'],
    [8, 'doc_rao', -30, 'checked_in', 'clinic', 'online'],
    [2, 'doc_rao', -15, 'checked_in', 'clinic', 'walk_in'],
    [0, 'doc_rao', 10, 'booked', 'video', 'online'],
    [4, 'doc_rao', 30, 'booked', 'clinic', 'online'],
    [9, 'doc_rao', 60, 'booked', 'clinic', 'reception'],
    [5, 'doc_rao', 105, 'booked', 'clinic', 'online'],
    [11, 'doc_mehta', -45, 'completed', 'clinic', 'online'],
    [1, 'doc_mehta', -15, 'checked_in', 'clinic', 'online'],
    [7, 'doc_mehta', 45, 'booked', 'video', 'online'],
    [10, 'doc_rao', -45, 'no_show', 'clinic', 'online'],
  ]
  todayPlan
    .slice()
    .sort((a, b) => a[2] - b[2])
    .forEach(([pi, doctorId, mins, status, type, source], i) => {
      const doc = doctors.find((d) => d.id === doctorId)!
      const start = new Date(base.getTime() + mins * 60_000)
      const p = patients[pi]!
      const apptId = `apt_t${i}`
      const fee = type === 'video' ? doc.feeVideo : doc.feeClinic
      const checkedIn = status === 'checked_in' || status === 'completed' || status === 'in_consultation'
      const paid = source === 'online' || status === 'completed'
      appointments.push({
        id: apptId,
        clinicId,
        doctorId,
        patientId: p.id,
        start: start.toISOString(),
        end: new Date(start.getTime() + doc.slotMinutes * 60_000).toISOString(),
        type,
        status,
        source,
        token: checkedIn ? nextToken(doctorId) : null,
        checkedInAt: checkedIn ? new Date(start.getTime() - 5 * 60_000).toISOString() : null,
        paymentStatus: paid ? 'paid' : 'unpaid',
        fee,
        consentAt: type === 'video' ? start.toISOString() : null,
        visitId: null,
        createdAt: new Date(start.getTime() - 86400_000).toISOString(),
      })
      if (paid) {
        payments.push({
          id: `pay_t${i}`,
          clinicId,
          appointmentId: apptId,
          patientId: p.id,
          amount: fee,
          method: source === 'online' ? 'upi' : 'cash',
          status: 'captured',
          refundStatus: 'none',
          refundedAmount: 0,
          gatewayRef: source === 'online' ? `pay_TEST${2000 + i}` : undefined,
          createdAt: new Date(start.getTime() - 86400_000).toISOString(),
        })
      }
    })

  // A spread of past 30 days of completed appointments, for the reports dashboard.
  for (let d = 1; d <= 30; d++) {
    const day = addDays(today, -d)
    const count = 3 + ((d * 7) % 5)
    for (let k = 0; k < count; k++) {
      const doctorId = k % 3 === 2 ? 'doc_mehta' : 'doc_rao'
      const doc = doctors.find((x) => x.id === doctorId)!
      const type = k % 4 === 3 ? 'video' : 'clinic'
      const pi = (d + k) % patients.length
      const start = new Date(`${day}T${String(9 + k).padStart(2, '0')}:30:00+05:30`)
      const noShow = (d + k) % 11 === 0
      const fee = type === 'video' ? doc.feeVideo : doc.feeClinic
      const aid = `apt_r${d}_${k}`
      appointments.push({
        id: aid,
        clinicId,
        doctorId,
        patientId: patients[pi]!.id,
        start: start.toISOString(),
        end: new Date(start.getTime() + 15 * 60_000).toISOString(),
        type,
        status: noShow ? 'no_show' : 'completed',
        source: k % 2 ? 'online' : 'walk_in',
        token: k + 1,
        paymentStatus: noShow ? 'unpaid' : 'paid',
        fee,
        createdAt: start.toISOString(),
      })
      if (!noShow)
        payments.push({
          id: `pay_r${d}_${k}`,
          clinicId,
          appointmentId: aid,
          patientId: patients[pi]!.id,
          amount: fee,
          method: k % 2 ? 'upi' : 'cash',
          status: 'captured',
          refundStatus: 'none',
          refundedAmount: 0,
          createdAt: start.toISOString(),
        })
    }
  }

  const templates: RxTemplate[] = [
    {
      id: 'tpl_fever',
      doctorId: 'doc_rao',
      name: 'Viral fever',
      items: [
        {
          medicine: 'Paracetamol 650 mg',
          dose: '1-1-1',
          timing: 'after_food',
          days: 3,
          instructions: 'Only if temperature above 100°F',
        },
        { medicine: 'Cetirizine 10 mg', dose: '0-0-1', timing: 'after_food', days: 5 },
        {
          medicine: 'ORS 21 g',
          dose: 'SOS',
          timing: 'any',
          days: 3,
          instructions: '1 sachet in 1 litre water',
        },
      ],
      advice: 'Rest, plenty of fluids, light diet. Return if fever lasts more than 3 days.',
    },
    {
      id: 'tpl_gastritis',
      doctorId: 'doc_rao',
      name: 'Acidity / gastritis',
      items: [
        { medicine: 'Pantoprazole 40 mg', dose: '1-0-0', timing: 'empty_stomach', days: 14 },
        { medicine: 'Domperidone 10 mg', dose: '1-0-1', timing: 'before_food', days: 5 },
      ],
      advice: 'Avoid spicy and oily food, tea and coffee on an empty stomach.',
    },
    {
      id: 'tpl_urti',
      doctorId: 'doc_mehta',
      name: 'Child cold & cough',
      items: [
        {
          medicine: 'Paracetamol syrup 250 mg/5 ml',
          dose: 'SOS',
          timing: 'after_food',
          days: 3,
          instructions: '5 ml if fever',
        },
        {
          medicine: 'Ambroxol syrup 15 mg/5 ml',
          dose: '1-1-1',
          timing: 'after_food',
          days: 5,
          instructions: '2.5 ml',
        },
      ],
      advice: 'Steam inhalation, warm fluids.',
    },
  ]

  const notifications: NotificationRow[] = []

  return {
    version: DB_VERSION,
    clinics: [
      clinic,
      // Other tenants, so the super admin panel and tenant isolation have something to show.
      {
        ...clinic,
        id: 'cln_lotus',
        slug: 'lotus',
        name: 'Lotus Skin & Hair Clinic',
        city: 'Pune',
        email: 'hi@lotus.example',
        plan: {
          plan: 'trial',
          status: 'trialing',
          trialEndsAt: addDays(today, 6),
          doctorLimit: 1,
          renewsAt: null,
        },
      },
      {
        ...clinic,
        id: 'cln_care',
        slug: 'carepoint',
        name: 'CarePoint Diagnostics',
        city: 'Hyderabad',
        email: 'ops@carepoint.example',
        plan: {
          plan: 'multi',
          status: 'payment_failed',
          trialEndsAt: null,
          doctorLimit: 15,
          renewsAt: addDays(today, -2),
        },
      },
    ],
    users,
    doctors: [
      ...doctors,
      {
        ...doctors[0]!,
        id: 'doc_lotus',
        clinicId: 'cln_lotus',
        userId: null,
        name: 'Dr. Kavya Desai',
        specialty: 'Dermatologist',
      },
      {
        ...doctors[0]!,
        id: 'doc_care1',
        clinicId: 'cln_care',
        userId: null,
        name: 'Dr. Sameer Ali',
        specialty: 'Radiologist',
      },
    ],
    schedules: {
      doc_rao: defaultWeek(15),
      doc_mehta: defaultWeek(15),
      doc_lotus: defaultWeek(20),
      doc_care1: defaultWeek(15),
    },
    leaves: [],
    patients,
    appointments,
    visits,
    prescriptions,
    attachments: [],
    payments,
    notifications,
    medicines,
    templates,
    sessions: [],
    challenges: [],
    otps: [],
    holds: [],
    orders: [],
    resetTokens: [],
    callStats: Array.from({ length: 40 }, (_, i) => ({
      clinicId: i % 3 === 0 ? 'cln_care' : i % 3 === 1 ? 'cln_lotus' : 'cln_sunrise',
      appointmentId: `apt_q${i}`,
      rttMs: 80 + ((i * 37) % 160),
      reconnects: i % 7 === 0 ? 2 : i % 5 === 0 ? 1 : 0,
      ok: i % 13 !== 0,
      at: new Date(now.getTime() - i * 86400_000 * 0.7).toISOString(),
    })),
    counters,
  }
}

export const newId = id
