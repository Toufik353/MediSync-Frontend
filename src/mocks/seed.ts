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
  /** Clinic day the demo data was made for; a new day reseeds so dates stay current. */
  seedDay?: string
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

export const DB_VERSION = 5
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
  ['Vikram Joshi', '+919800000012', '1985-02-17', 'male', 'A+', [], ['Migraine']],
  ['Anjali Deshmukh', '+919800000013', '1992-09-04', 'female', 'O+', [], ['Iron deficiency anaemia']],
  [
    'Ravi Shankar Prasad',
    '+919800000014',
    '1963-06-21',
    'male',
    'B+',
    ['Sulfa drugs'],
    ['Type 2 diabetes', 'CKD stage 2'],
  ],
  ['Nandini Hegde', '+919800000015', '1994-12-02', 'female', 'AB-', [], ['Pregnancy (24 weeks)']],
  ['Siddharth Menon', '+919800000016', '2015-03-15', 'male', 'O+', ['Dust mites'], ['Allergic rhinitis']],
  [
    'Kavitha Subramanian',
    '+919800000017',
    '1971-08-29',
    'female',
    'A+',
    ['Codeine'],
    ['Hypothyroidism', 'Osteoporosis'],
  ],
  [
    'Mohammed Rafiq',
    '+919800000018',
    '1955-11-11',
    'male',
    'B-',
    [],
    ['Coronary artery disease', 'Hypertension'],
  ],
  ['Priyanka Chatterjee', '+919800000019', '1997-01-23', 'female', 'O+', [], ['Acne vulgaris']],
  ['Harpreet Kaur', '+919800000020', '1980-05-06', 'female', 'A+', ['Penicillin'], ['Rheumatoid arthritis']],
  ['Aditya Kulkarni', '+919800000003', '2019-07-14', 'male', 'A+', [], []],
  ['Gopal Krishnan', '+919800000021', '1944-10-30', 'male', 'O+', [], ["Parkinson's disease", 'BPH']],
  ['Zara Sheikh', '+919800000022', '2009-04-18', 'female', 'B+', [], ['Type 1 diabetes']],
  ['Deepak Yadav', '+919800000023', '1990-08-08', 'male', 'O-', [], ['Low back pain']],
]

/** A weekly schedule from simple (weekdays, sessions) rules. */
const week = (
  days: number[],
  sessions: [string, string, 'both' | 'clinic' | 'video'][],
  slotMinutes: number,
): ScheduleBlock[] =>
  days.flatMap((wd) =>
    sessions.map(([start, end, mode], i) => ({
      id: `b${wd}${'abc'[i]}`,
      weekday: wd,
      start,
      end,
      mode,
      slotMinutes,
    })),
  )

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
    {
      id: 'doc_joshi',
      clinicId,
      userId: 'usr_joshi',
      name: 'Dr. Neha Joshi',
      specialty: 'Gynaecologist',
      qualification: 'MBBS, MS (Obstetrics & Gynaecology)',
      registrationNo: 'KMC 77812',
      feeClinic: 70000,
      feeVideo: 60000,
      slotMinutes: 20,
      bio: 'Pregnancy care, PCOS, menstrual problems and menopause.',
      active: true,
      color: '#db2777',
    },
    {
      id: 'doc_pillai',
      clinicId,
      userId: 'usr_pillai',
      name: 'Dr. Suresh Pillai',
      specialty: 'Orthopaedic Surgeon',
      qualification: 'MBBS, MS (Orthopaedics)',
      registrationNo: 'KMC 65120',
      feeClinic: 80000,
      feeVideo: 60000,
      slotMinutes: 15,
      bio: 'Joint pain, back pain, sports injuries and fracture follow-ups.',
      active: true,
      color: '#b45309',
    },
    {
      id: 'doc_hegde',
      clinicId,
      userId: 'usr_hegde',
      name: 'Dr. Divya Hegde',
      specialty: 'Dermatologist',
      qualification: 'MBBS, MD (DVL)',
      registrationNo: 'KMC 98144',
      feeClinic: 60000,
      feeVideo: 50000,
      slotMinutes: 15,
      bio: 'Acne, eczema, hair fall and skin allergies. Video follow-ups welcome.',
      active: true,
      color: '#2563eb',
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
      id: 'usr_admin2',
      clinicId,
      name: 'Arvind Kumar',
      email: 'arvind.kumar@sunrise.example',
      role: 'admin',
      twoFactorEnabled: true,
      totpSecret: 'DEMOSECRET',
      status: 'active',
      permissions: [...perms.admin],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_joshi',
      clinicId,
      name: 'Dr. Neha Joshi',
      email: 'neha.joshi@sunrise.example',
      role: 'doctor',
      doctorId: 'doc_joshi',
      twoFactorEnabled: true,
      totpSecret: 'DEMOSECRET',
      status: 'active',
      permissions: [...perms.doctor],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_pillai',
      clinicId,
      name: 'Dr. Suresh Pillai',
      email: 'suresh.pillai@sunrise.example',
      role: 'doctor',
      doctorId: 'doc_pillai',
      twoFactorEnabled: false,
      status: 'active',
      permissions: [...perms.doctor],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_hegde',
      clinicId,
      name: 'Dr. Divya Hegde',
      email: 'divya.hegde@sunrise.example',
      role: 'doctor',
      doctorId: 'doc_hegde',
      twoFactorEnabled: false,
      status: 'invited',
      permissions: [...perms.doctor],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_reception2',
      clinicId,
      name: 'Anjali Nair',
      email: 'anjali.nair@sunrise.example',
      role: 'receptionist',
      twoFactorEnabled: false,
      status: 'active',
      permissions: [...perms.receptionist],
      password: DEMO_PASSWORD,
    },
    {
      id: 'usr_reception3',
      clinicId,
      name: 'Mohan Das',
      email: 'mohan.das@sunrise.example',
      role: 'receptionist',
      twoFactorEnabled: false,
      status: 'deactivated',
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
      email:
        dob && dob < '2006-01-01' && i % 2 === 0
          ? `${name.toLowerCase().split(' ')[0]}.${name.toLowerCase().split(' ').slice(-1)[0]}@mail.example`
          : null,
      createdAt: new Date(new Date(createdAt).getTime() + i * 3 * 86400_000).toISOString(),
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
    [
      12,
      'doc_rao',
      50,
      'Throbbing headache with nausea, 3 episodes this month',
      ['Migraine without aura'],
      [
        ['Naproxen 500 mg', 'SOS', 'after_food', 10],
        ['Propranolol 20 mg', '1-0-1', 'after_food', 30],
      ],
    ],
    [
      13,
      'doc_joshi',
      28,
      'Tiredness, heavy periods',
      ['Iron deficiency anaemia', 'Menorrhagia'],
      [
        ['Ferrous ascorbate 100 mg', '0-1-0', 'after_food', 90],
        ['Tranexamic acid 500 mg', '1-1-1', 'after_food', 5],
      ],
    ],
    [
      14,
      'doc_rao',
      40,
      'Swelling of feet, sugar review',
      ['Type 2 diabetes', 'CKD stage 2'],
      [
        ['Linagliptin 5 mg', '1-0-0', 'after_food', 30],
        ['Telmisartan 40 mg', '1-0-0', 'after_food', 30],
      ],
    ],
    [
      15,
      'doc_joshi',
      18,
      'Routine antenatal check, 22 weeks',
      ['Antenatal care, uncomplicated'],
      [
        ['Folic acid 5 mg', '0-1-0', 'after_food', 30],
        ['Calcium + Vitamin D3 500 mg', '1-0-1', 'after_food', 30],
      ],
    ],
    [
      16,
      'doc_mehta',
      25,
      'Sneezing and blocked nose every morning',
      ['Allergic rhinitis'],
      [
        ['Montelukast 4 mg', '0-0-1', 'after_food', 14],
        ['Fluticasone nasal spray 50 mcg', '1-0-0', 'any', 30],
      ],
    ],
    [
      17,
      'doc_pillai',
      55,
      'Back pain after a fall',
      ['Osteoporotic wedge fracture L1'],
      [
        ['Calcium + Vitamin D3 500 mg', '0-1-0', 'after_food', 90],
        ['Alendronate 70 mg', 'Weekly', 'empty_stomach', 84],
      ],
    ],
    [
      18,
      'doc_rao',
      33,
      'Chest heaviness on climbing stairs',
      ['Stable angina', 'Hypertension'],
      [
        ['Aspirin 75 mg', '0-1-0', 'after_food', 30],
        ['Atorvastatin 40 mg', '0-0-1', 'after_food', 30],
        ['Metoprolol 25 mg', '1-0-1', 'after_food', 30],
      ],
    ],
    [
      19,
      'doc_hegde',
      20,
      'Pimples on face for 6 months',
      ['Acne vulgaris, moderate'],
      [
        ['Adapalene 0.1% gel', '0-0-1', 'any', 60],
        ['Doxycycline 100 mg', '1-0-0', 'after_food', 30],
      ],
    ],
    [
      20,
      'doc_pillai',
      16,
      'Morning stiffness in both hands',
      ['Rheumatoid arthritis, flare'],
      [
        ['Methotrexate 7.5 mg', 'Weekly', 'after_food', 84],
        ['Folic acid 5 mg', 'Weekly', 'after_food', 84],
      ],
    ],
    [
      23,
      'doc_mehta',
      12,
      'Low sugar episodes at school',
      ['Type 1 diabetes, hypoglycaemia'],
      [['Insulin glargine 100 IU/ml', '0-0-1', 'any', 30]],
    ],
    [
      24,
      'doc_pillai',
      8,
      'Lower back pain after lifting',
      ['Mechanical low back pain'],
      [
        ['Aceclofenac 100 mg + Paracetamol 325 mg', '1-0-1', 'after_food', 5],
        ['Thiocolchicoside 4 mg', '1-0-1', 'after_food', 5],
      ],
    ],
    [
      22,
      'doc_rao',
      4,
      'Tremor review, poor sleep',
      ["Parkinson's disease", 'Insomnia'],
      [['Levodopa + Carbidopa 100/25 mg', '1-1-1', 'before_food', 30]],
    ],
    [
      7,
      'doc_joshi',
      38,
      'Irregular periods, weight gain',
      ['PCOS'],
      [['Metformin 500 mg', '1-0-1', 'after_food', 90]],
    ],
    [
      9,
      'doc_hegde',
      3,
      'Itchy rash on arms after new detergent',
      ['Contact dermatitis'],
      [
        ['Mometasone 0.1% cream', '1-0-1', 'any', 7],
        ['Levocetirizine 5 mg', '0-0-1', 'after_food', 7],
      ],
    ],
  ]

  const EXAM: Record<string, string> = {
    Gynaecologist: 'Abdomen soft. No pallor of concern. Fundal height matches dates where applicable.',
    'Orthopaedic Surgeon': 'Local tenderness, range of movement reduced by pain. No neurological deficit.',
    Dermatologist: 'Lesions examined under good light. No secondary infection.',
    Paediatrician: 'Active and playful. Chest: few wheezes / clear. Growth on centile.',
  }
  const ADVICE = [
    'Drink plenty of water. Return if symptoms worsen.',
    'Take medicines on time. Review in 4 weeks with reports.',
    'Walk 30 minutes daily. Low salt, low sugar diet.',
    'Avoid self-medication. Come back if fever or pain increases.',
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
        weightKg: pi === 1 ? 24 : pi === 16 ? 32 : pi === 23 ? 45 : w,
        heightCm: pi === 1 ? 122 : pi === 16 ? 136 : pi === 23 ? 158 : 160 + ((hi * 3) % 20),
      },
      complaints: complaint,
      examination: EXAM[doc.specialty] ?? 'General condition stable. Chest clear on auscultation.',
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
      advice: ADVICE[hi % ADVICE.length]!,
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
      method: (['cash', 'upi', 'card', 'upi'] as const)[hi % 4]!,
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
  for (const d of doctors) counters[`token:${clinicId}:${today}:${d.id}`] = 0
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
    [21, 'doc_mehta', 45, 'booked', 'video', 'online'],
    [10, 'doc_rao', -45, 'no_show', 'clinic', 'online'],
    [12, 'doc_rao', 135, 'booked', 'clinic', 'online'],
    [22, 'doc_rao', 165, 'booked', 'clinic', 'reception'],
    [23, 'doc_mehta', 75, 'booked', 'clinic', 'online'],
    [16, 'doc_mehta', 105, 'booked', 'video', 'online'],
    [13, 'doc_joshi', -40, 'completed', 'clinic', 'online'],
    [7, 'doc_joshi', -10, 'checked_in', 'clinic', 'online'],
    [15, 'doc_joshi', 20, 'booked', 'clinic', 'online'],
    [20, 'doc_pillai', -20, 'checked_in', 'clinic', 'walk_in'],
    [24, 'doc_pillai', 40, 'booked', 'clinic', 'online'],
    [17, 'doc_pillai', 90, 'booked', 'clinic', 'reception'],
    [19, 'doc_hegde', 15, 'booked', 'video', 'online'],
    [18, 'doc_hegde', 60, 'cancelled', 'clinic', 'online'],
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
    const count = 4 + ((d * 7) % 5)
    for (let k = 0; k < count; k++) {
      const doctorId = (['doc_rao', 'doc_mehta', 'doc_rao', 'doc_joshi', 'doc_pillai', 'doc_hegde'] as const)[
        (d + k) % 6
      ]!
      const doc = doctors.find((x) => x.id === doctorId)!
      const type = k % 4 === 3 ? 'video' : 'clinic'
      const pi = (d + k) % patients.length
      const start = new Date(
        `${day}T${String(k < 5 ? 9 + k : 12 + k).padStart(2, '0')}:${k % 2 ? '15' : '30'}:00+05:30`,
      )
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
      const online = k % 2 === 1
      if (online && (d + k) % 9 === 0)
        // A declined attempt before the successful one, as real gateways produce.
        payments.push({
          id: `pay_rf${d}_${k}`,
          clinicId,
          appointmentId: aid,
          patientId: patients[pi]!.id,
          amount: fee,
          method: 'card',
          status: 'failed',
          refundStatus: 'none',
          refundedAmount: 0,
          gatewayRef: `pay_TEST${7000 + d * 10 + k}`,
          createdAt: new Date(start.getTime() - 86400_000 - 5 * 60_000).toISOString(),
        })
      const refund = (d + k) % 13 === 0 ? 'full' : (d + k) % 17 === 0 ? 'partial' : 'none'
      if (!noShow)
        payments.push({
          id: `pay_r${d}_${k}`,
          clinicId,
          appointmentId: aid,
          patientId: patients[pi]!.id,
          amount: fee,
          method: online
            ? ((['upi', 'card', 'upi', 'netbanking'] as const)[d % 4] ?? 'upi')
            : k % 4 === 0
              ? 'cash'
              : 'upi',
          status: 'captured',
          refundStatus: refund,
          refundedAmount: refund === 'full' ? fee : refund === 'partial' ? fee / 2 : 0,
          gatewayRef: online ? `pay_TEST${5000 + d * 10 + k}` : undefined,
          createdAt: (online ? new Date(start.getTime() - 86400_000) : start).toISOString(),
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
    {
      id: 'tpl_htn',
      doctorId: 'doc_rao',
      name: 'Hypertension, new',
      items: [{ medicine: 'Amlodipine 5 mg', dose: '1-0-0', timing: 'after_food', days: 30 }],
      advice: 'Less than 5 g salt a day. Check BP twice a week and bring the readings.',
    },
    {
      id: 'tpl_dm',
      doctorId: 'doc_rao',
      name: 'Type 2 diabetes, new',
      items: [
        { medicine: 'Metformin 500 mg', dose: '1-0-1', timing: 'after_food', days: 30 },
        { medicine: 'Vitamin B12 1500 mcg', dose: '0-1-0', timing: 'after_food', days: 30 },
      ],
      advice: 'No sweets or sugary drinks. Walk 30 minutes daily. HbA1c after 3 months.',
    },
    {
      id: 'tpl_age',
      doctorId: 'doc_rao',
      name: 'Acute gastroenteritis',
      items: [
        {
          medicine: 'ORS 21 g',
          dose: 'SOS',
          timing: 'any',
          days: 3,
          instructions: 'After every loose stool',
        },
        {
          medicine: 'Ondansetron 4 mg',
          dose: 'SOS',
          timing: 'before_food',
          days: 3,
          instructions: 'If vomiting',
        },
        { medicine: 'Racecadotril 100 mg', dose: '1-1-1', timing: 'before_food', days: 3 },
      ],
      advice:
        'Home food, curd rice, coconut water. Come back if there is blood in stool or no urine for 6 hours.',
    },
    {
      id: 'tpl_child_fever',
      doctorId: 'doc_mehta',
      name: 'Child fever',
      items: [
        {
          medicine: 'Paracetamol syrup 250 mg/5 ml',
          dose: 'SOS',
          timing: 'after_food',
          days: 3,
          instructions: '15 mg/kg, at least 6 hours apart',
        },
      ],
      advice: 'Sponge with tap water. Watch for fits, rash or drowsiness.',
    },
    {
      id: 'tpl_rhinitis',
      doctorId: 'doc_mehta',
      name: 'Allergic rhinitis (child)',
      items: [
        { medicine: 'Montelukast 4 mg', dose: '0-0-1', timing: 'after_food', days: 14 },
        {
          medicine: 'Fluticasone nasal spray 50 mcg',
          dose: '1-0-0',
          timing: 'any',
          days: 30,
          instructions: '1 puff each nostril',
        },
      ],
      advice: 'Wash pillow covers weekly in hot water. Avoid soft toys in bed.',
    },
    {
      id: 'tpl_anc',
      doctorId: 'doc_joshi',
      name: 'Antenatal, second trimester',
      items: [
        { medicine: 'Ferrous ascorbate 100 mg', dose: '0-1-0', timing: 'after_food', days: 30 },
        { medicine: 'Calcium + Vitamin D3 500 mg', dose: '1-0-1', timing: 'after_food', days: 30 },
      ],
      advice: 'Iron and calcium 2 hours apart. Report bleeding, leaking or reduced baby movements at once.',
    },
    {
      id: 'tpl_lbp',
      doctorId: 'doc_pillai',
      name: 'Low back pain',
      items: [
        { medicine: 'Aceclofenac 100 mg + Paracetamol 325 mg', dose: '1-0-1', timing: 'after_food', days: 5 },
        { medicine: 'Thiocolchicoside 4 mg', dose: '1-0-1', timing: 'after_food', days: 5 },
        { medicine: 'Pantoprazole 40 mg', dose: '1-0-0', timing: 'empty_stomach', days: 5 },
      ],
      advice:
        'Hot fomentation. Avoid lifting weights and forward bending for 2 weeks. Back exercises as shown.',
    },
    {
      id: 'tpl_acne',
      doctorId: 'doc_hegde',
      name: 'Acne, mild to moderate',
      items: [
        {
          medicine: 'Adapalene 0.1% gel',
          dose: '0-0-1',
          timing: 'any',
          days: 60,
          instructions: 'Pea-sized amount at night',
        },
        { medicine: 'Clindamycin 1% gel', dose: '1-0-0', timing: 'any', days: 30 },
      ],
      advice: 'Gentle face wash twice a day. Do not squeeze pimples. Use sunscreen.',
    },
  ]

  // Lab reports and scans on patient records (the files are drawn on demand by the mock storage).
  const att = (
    i: number,
    pi: number,
    name: string,
    kind: Attachment['kind'],
    daysAgo: number,
    by: Attachment['uploadedBy'] = 'staff',
  ): Attachment => ({
    id: `att_s${i}`,
    clinicId,
    patientId: patients[pi]!.id,
    visitId: null,
    fileId: `file_seed_${i}`,
    name,
    mime: 'image/svg+xml',
    size: 38_000 + i * 2_150,
    kind,
    uploadedBy: by,
    createdAt: new Date(now.getTime() - daysAgo * 86400_000).toISOString(),
  })
  const attachments: Attachment[] = [
    att(1, 0, 'Thyroid profile (TSH, T3, T4)', 'blood_test', 88),
    att(2, 0, 'Complete blood count', 'blood_test', 20, 'patient'),
    att(3, 2, 'HbA1c and fasting sugar', 'blood_test', 15),
    att(4, 2, 'Lipid profile', 'blood_test', 15),
    att(5, 5, 'X-ray both knees (standing)', 'x_ray', 44),
    att(6, 10, 'Chest X-ray PA view', 'x_ray', 7),
    att(7, 18, 'ECG 12-lead', 'ecg', 33),
    att(8, 15, 'Anomaly scan (USG) 20 weeks', 'scan', 30, 'patient'),
    att(9, 13, 'Haemoglobin and iron studies', 'blood_test', 29),
    att(10, 14, 'Kidney function test', 'blood_test', 40),
    att(11, 17, 'DEXA scan', 'scan', 56),
    att(12, 20, 'RA factor and anti-CCP', 'blood_test', 17, 'patient'),
    att(13, 23, 'Glucose log (2 weeks)', 'other', 12, 'patient'),
  ]

  // Leave history and upcoming leave.
  const leaves: Leave[] = [
    {
      id: 'lv_1',
      doctorId: 'doc_rao',
      from: addDays(today, -40),
      to: addDays(today, -38),
      reason: 'Medical conference, Chennai',
    },
    {
      id: 'lv_2',
      doctorId: 'doc_rao',
      from: addDays(today, 18),
      to: addDays(today, 19),
      reason: 'Family function',
    },
    {
      id: 'lv_3',
      doctorId: 'doc_mehta',
      from: addDays(today, -25),
      to: addDays(today, -25),
      reason: 'Personal',
    },
    {
      id: 'lv_4',
      doctorId: 'doc_mehta',
      from: addDays(today, 9),
      to: addDays(today, 9),
      reason: 'IAP vaccination workshop',
    },
    {
      id: 'lv_5',
      doctorId: 'doc_joshi',
      from: addDays(today, -12),
      to: addDays(today, -10),
      reason: 'Unwell',
    },
    {
      id: 'lv_6',
      doctorId: 'doc_joshi',
      from: addDays(today, 25),
      to: addDays(today, 29),
      reason: 'Annual vacation',
    },
    {
      id: 'lv_7',
      doctorId: 'doc_pillai',
      from: addDays(today, -60),
      to: addDays(today, -56),
      reason: 'Arthroscopy training, Mumbai',
    },
    {
      id: 'lv_8',
      doctorId: 'doc_pillai',
      from: addDays(today, 5),
      to: addDays(today, 5),
      reason: 'Surgery list at partner hospital',
    },
    {
      id: 'lv_9',
      doctorId: 'doc_hegde',
      from: addDays(today, -8),
      to: addDays(today, -8),
      reason: 'Personal',
    },
    {
      id: 'lv_10',
      doctorId: 'doc_hegde',
      from: addDays(today, 14),
      to: addDays(today, 15),
      reason: 'Dermatology conference, Goa',
    },
  ]

  // Messages the clinic "sent" before today, so the Message inbox isn't empty on first open.
  const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString()
  const portal = `${typeof location === 'undefined' ? '' : location.origin}/me`
  const notifications = (
    [
      {
        id: 'ntf_s1',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000001',
        template: 'reminder_1h',
        text: 'Reminder: your video consultation with Dr. Ananya Rao at Sunrise Family Clinic is in about an hour.',
        status: 'delivered',
        createdAt: ago(50),
      },
      {
        id: 'ntf_s2',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000013',
        template: 'prescription_ready',
        text: `Your prescription from Sunrise Family Clinic is ready. View or download it in your patient portal: ${portal}`,
        status: 'delivered',
        createdAt: ago(35),
      },
      {
        id: 'ntf_s3',
        clinicId,
        channel: 'sms',
        recipient: '+919800000020',
        template: 'walk_in_token',
        text: 'Sunrise Family Clinic: your token is 1 for Dr. Suresh Pillai. Please wait in the lobby.',
        status: 'delivered',
        createdAt: ago(25),
      },
      {
        id: 'ntf_s4',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000018',
        template: 'booking_cancelled',
        text: 'Cancelled: Mohammed Rafiq with Dr. Divya Hegde today. A full refund of ₹600 has been started and reaches your account in 5–7 working days.',
        status: 'delivered',
        createdAt: ago(180),
      },
      {
        id: 'ntf_s5',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000015',
        template: 'reminder_24h',
        text: 'Reminder: your appointment at Sunrise Family Clinic is tomorrow.',
        status: 'delivered',
        createdAt: ago(60 * 20),
      },
      {
        id: 'ntf_s6',
        clinicId,
        channel: 'email',
        recipient: 'divya.hegde@sunrise.example',
        template: 'staff_invite',
        text: 'Priya Sharma invited you to join Sunrise Family Clinic on MediSync as a doctor. The invite link expires in 7 days.',
        status: 'delivered',
        createdAt: ago(60 * 26),
      },
      {
        id: 'ntf_s7',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000019',
        template: 'booking_confirmed',
        text: 'Booked: Priyanka Chatterjee with Dr. Divya Hegde (video). Paid ₹500. Join from your patient portal.',
        status: 'delivered',
        createdAt: ago(60 * 30),
      },
      {
        id: 'ntf_s8',
        clinicId,
        channel: 'sms',
        recipient: '+919800000021',
        template: 'booking_confirmed',
        text: 'Booked: Gopal Krishnan with Dr. Ananya Rao. Address: 12, 4th Cross, Indiranagar, Bengaluru.',
        status: 'failed',
        createdAt: ago(60 * 32),
      },
      {
        id: 'ntf_s9',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000021',
        template: 'booking_confirmed',
        text: 'Booked: Gopal Krishnan with Dr. Ananya Rao. Address: 12, 4th Cross, Indiranagar, Bengaluru.',
        status: 'delivered',
        createdAt: ago(60 * 32 - 2),
      },
      {
        id: 'ntf_s10',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000022',
        template: 'follow_up_scheduled',
        text: 'Dr. Vikram Mehta has asked Zara Sheikh to come back for a follow-up. Book a slot: Sunrise Family Clinic booking page.',
        status: 'delivered',
        createdAt: ago(60 * 24 * 12),
      },
      {
        id: 'ntf_s11',
        clinicId,
        channel: 'whatsapp',
        recipient: '+919800000004',
        template: 'refund_issued',
        text: 'Refund of ₹500 for your appointment at Sunrise Family Clinic has been issued.',
        status: 'delivered',
        createdAt: ago(60 * 24 * 13),
      },
      {
        id: 'ntf_s12',
        clinicId,
        channel: 'email',
        recipient: 'rohan.gupta@mail.example',
        template: 'prescription_ready',
        text: `Your prescription from Sunrise Family Clinic is ready. View or download it in your patient portal: ${portal}`,
        status: 'delivered',
        createdAt: ago(60 * 24 * 14),
      },
    ] satisfies NotificationRow[]
  ).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) as NotificationRow[]

  const db: Db = {
    version: DB_VERSION,
    seedDay: today,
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
      ...(
        [
          ['cln_shanti', 'shanti-kids', "Shanti Children's Clinic", 'Chennai', 'multi', 'active', 15, 95],
          ['cln_healwell', 'healwell', 'Healwell Polyclinic', 'New Delhi', 'clinic', 'active', 5, 210],
          ['cln_riverside', 'riverside-ortho', 'Riverside Ortho Care', 'Nashik', 'solo', 'active', 1, 160],
          [
            'cln_greenvalley',
            'green-valley-dental',
            'Green Valley Dental',
            'Mysuru',
            'trial',
            'trialing',
            1,
            9,
          ],
          ['cln_nirmal', 'nirmal-eye', 'Nirmal Eye Centre', 'Ahmedabad', 'clinic', 'active', 5, 300],
          ['cln_harbour', 'harbour-heart', 'Harbour Heart Clinic', 'Kochi', 'multi', 'active', 15, 75],
          ['cln_ganga', 'ganga-women', "Ganga Women's Clinic", 'Lucknow', 'clinic', 'payment_failed', 5, 140],
          [
            'cln_sunshine',
            'sunshine-physio',
            'Sunshine Physio & Rehab',
            'Jaipur',
            'solo',
            'read_only',
            1,
            400,
          ],
        ] as const
      ).map(([cid, slug, name, city, plan, status, doctorLimit, age]) => ({
        ...clinic,
        id: cid,
        slug,
        name,
        city,
        address: 'Main Road',
        phone: '+91' + (8000000000 + age * 1_234_567).toString().slice(0, 10),
        email: `contact@${slug}.example`,
        about: '',
        createdAt: new Date(now.getTime() - age * 86400_000).toISOString(),
        plan: {
          plan,
          status,
          doctorLimit,
          trialEndsAt: status === 'trialing' ? addDays(today, 14 - age) : null,
          renewsAt:
            status === 'trialing'
              ? null
              : status === 'payment_failed'
                ? addDays(today, -3)
                : addDays(today, (age * 7) % 30),
        },
      })),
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
      ...(
        [
          ['doc_shanti1', 'cln_shanti', 'Dr. Lakshmi Venkatesh', 'Paediatrician'],
          ['doc_shanti2', 'cln_shanti', 'Dr. Karthik Raman', 'Neonatologist'],
          ['doc_healwell1', 'cln_healwell', 'Dr. Rajiv Malhotra', 'General Physician'],
          ['doc_healwell2', 'cln_healwell', 'Dr. Swati Arora', 'ENT Specialist'],
          ['doc_river1', 'cln_riverside', 'Dr. Prakash Patil', 'Orthopaedic Surgeon'],
          ['doc_green1', 'cln_greenvalley', 'Dr. Shreya Gowda', 'Dentist'],
          ['doc_nirmal1', 'cln_nirmal', 'Dr. Hemant Shah', 'Ophthalmologist'],
          ['doc_harbour1', 'cln_harbour', 'Dr. Joseph Varghese', 'Cardiologist'],
          ['doc_harbour2', 'cln_harbour', 'Dr. Asha Thomas', 'Cardiologist'],
          ['doc_ganga1', 'cln_ganga', 'Dr. Ritu Srivastava', 'Gynaecologist'],
          ['doc_sun1', 'cln_sunshine', 'Dr. Manish Sharma', 'Physiotherapist'],
        ] as const
      ).map(([did, cid, name, specialty]) => ({
        ...doctors[0]!,
        id: did,
        clinicId: cid,
        userId: null,
        name,
        specialty,
      })),
    ],
    schedules: {
      doc_rao: defaultWeek(15),
      doc_mehta: defaultWeek(15),
      doc_joshi: week(
        [1, 2, 3, 4, 5, 6],
        [
          ['10:00', '14:00', 'both'],
          ['17:00', '20:00', 'clinic'],
        ],
        20,
      ),
      doc_pillai: week(
        [1, 2, 3, 4, 5, 6],
        [
          ['09:00', '13:00', 'clinic'],
          ['17:00', '21:00', 'both'],
        ],
        15,
      ),
      doc_hegde: [
        ...week(
          [1, 2, 3, 4, 5, 6],
          [
            ['11:00', '14:00', 'clinic'],
            ['16:00', '21:00', 'both'],
          ],
          15,
        ),
        ...week([0], [['18:00', '20:00', 'video']], 15),
      ],
      ...Object.fromEntries(
        [
          'doc_shanti1',
          'doc_shanti2',
          'doc_healwell1',
          'doc_healwell2',
          'doc_river1',
          'doc_green1',
          'doc_nirmal1',
          'doc_harbour1',
          'doc_harbour2',
          'doc_ganga1',
          'doc_sun1',
        ].map((d) => [d, defaultWeek(15)]),
      ),
      doc_lotus: defaultWeek(20),
      doc_care1: defaultWeek(15),
    },
    leaves,
    patients,
    appointments,
    visits,
    prescriptions,
    attachments,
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
  addUpcomingWeek(db, today)
  return db
}

export const newId = id


/** Upcoming bookings for the next 7 days (about 10 a day), placed on real free slots of each doctor's week. */
const UPCOMING_REASONS = [
  'Fever and body ache',
  'Follow-up for blood pressure',
  'Sugar review with reports',
  'Cough and cold for 4 days',
  'Child vaccination due',
  'Knee pain while climbing stairs',
  'Skin rash and itching',
  'Irregular periods',
  'Lower back pain',
  'Thyroid report review',
  'Acidity and bloating',
  'Hair fall',
  'Pregnancy check-up',
  'Ankle sprain follow-up',
]

function addUpcomingWeek(db: Db, today: string) {
  const clinicId = 'cln_sunrise'
  const doctors = db.doctors.filter((d) => d.clinicId === clinicId && d.active)
  const patients = db.patients.filter((p) => p.clinicId === clinicId)
  const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  let seq = 0
  for (let d = 1; d <= 7; d++) {
    const day = addDays(today, d)
    const weekday = new Date(`${day}T12:00:00+05:30`).getUTCDay()
    const onLeave = (doctorId: string) =>
      db.leaves.some((l) => l.doctorId === doctorId && l.from <= day && day <= l.to)
    // Every free slot of the day, per doctor, with the modes it allows.
    const slots = doctors
      .filter((doc) => !onLeave(doc.id))
      .map((doc) => ({
        doc,
        list: (db.schedules[doc.id] ?? [])
          .filter((b) => b.weekday === weekday)
          .flatMap((b) => {
            const out: { start: string; mode: string; minutes: number }[] = []
            for (let m = toMin(b.start); m + b.slotMinutes <= toMin(b.end); m += b.slotMinutes)
              out.push({ start: hhmm(m), mode: b.mode, minutes: b.slotMinutes })
            return out
          }),
      }))
      .filter((x) => x.list.length > 0)
    if (!slots.length) continue
    const count = 9 + (d % 3) // 9 to 11 a day
    const used = new Set<string>()
    for (let k = 0; k < count; k++) {
      const { doc, list } = slots[(d + k) % slots.length]!
      let idx = (d * 7 + k * 5) % list.length
      while (used.has(`${doc.id}${list[idx]!.start}`)) idx = (idx + 1) % list.length
      const slot = list[idx]!
      used.add(`${doc.id}${slot.start}`)
      const type: Appointment['type'] =
        slot.mode === 'video' || (slot.mode === 'both' && k % 4 === 1) ? 'video' : 'clinic'
      const source: Appointment['source'] = k % 5 === 2 ? 'reception' : 'online'
      const cancelled = (d + k) % 12 === 0
      const patient = patients[(d * 3 + k * 7) % patients.length]!
      const start = new Date(`${day}T${slot.start}:00+05:30`)
      const fee = type === 'video' ? doc.feeVideo : doc.feeClinic
      const paid = source === 'online'
      const bookedAt = new Date(Date.now() - ((k % 4) + 1) * 3 * 3600_000).toISOString()
      const aid = `apt_u${d}_${k}`
      seq++
      db.appointments.push({
        id: aid,
        clinicId,
        doctorId: doc.id,
        patientId: patient.id,
        start: start.toISOString(),
        end: new Date(start.getTime() + slot.minutes * 60_000).toISOString(),
        type,
        status: cancelled ? 'cancelled' : 'booked',
        source,
        token: null,
        checkedInAt: null,
        paymentStatus: paid ? (cancelled ? 'refunded' : 'paid') : 'unpaid',
        fee,
        consentAt: type === 'video' && paid ? bookedAt : null,
        visitId: null,
        reason: UPCOMING_REASONS[(d + k * 3) % UPCOMING_REASONS.length],
        createdAt: bookedAt,
      })
      if (paid)
        db.payments.push({
          id: `pay_u${d}_${k}`,
          clinicId,
          appointmentId: aid,
          patientId: patient.id,
          amount: fee,
          method: (['upi', 'card', 'upi', 'netbanking'] as const)[seq % 4]!,
          status: 'captured',
          refundStatus: cancelled ? 'full' : 'none',
          refundedAmount: cancelled ? fee : 0,
          gatewayRef: `pay_TEST${9000 + d * 20 + k}`,
          createdAt: bookedAt,
        })
    }
  }
}
