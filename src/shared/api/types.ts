/**
 * API types. In the real project these come from orval (BE-001 OpenAPI → shared/api/generated).
 * Until the backend publishes its spec, this file is the contract the MSW mocks implement.
 */

export type Role = 'admin' | 'doctor' | 'receptionist' | 'superadmin'

export type Permission =
  | 'clinic.manage'
  | 'staff.manage'
  | 'schedule.manage'
  | 'appointment.manage'
  | 'queue.manage'
  | 'patient.read'
  | 'patient.read.limited'
  | 'patient.write'
  | 'patient.phone.full'
  | 'visit.write'
  | 'prescription.write'
  | 'payment.read'
  | 'payment.refund'
  | 'reports.read'
  | 'billing.manage'
  | 'platform.admin'
  | 'dev.inbox'

export interface StaffUser {
  id: string
  clinicId: string | null
  name: string
  email: string
  role: Role
  doctorId?: string | null
  twoFactorEnabled: boolean
  status: 'active' | 'invited' | 'deactivated'
  permissions: Permission[]
}

export interface LoginResult {
  twoFactorRequired?: boolean
  twoFactorSetupRequired?: boolean
  challengeId?: string
  accessToken?: string
  user?: StaffUser
}

export interface PlanState {
  plan: 'trial' | 'solo' | 'clinic' | 'multi'
  status: 'trialing' | 'active' | 'payment_failed' | 'read_only'
  trialEndsAt?: string | null
  renewsAt?: string | null
  doctorLimit: number
}

export interface Clinic {
  id: string
  slug: string
  name: string
  phone: string
  email: string
  address: string
  city: string
  about?: string
  logoFileId?: string | null
  letterheadNote?: string
  onboardingStep: number // 0..6, 6 = done
  onboardingDone: boolean
  plan: PlanState
  settings: ClinicSettings
  createdAt: string
}

export interface ClinicSettings {
  reminder24h: boolean
  reminder1h: boolean
  followUpReminder: boolean
  cancellationWindowHours: number
  refundPercentInsideWindow: number
  refundPercentOutsideWindow: number
  flags: { aiDictation: boolean; tvMode: boolean }
}

export interface Doctor {
  id: string
  clinicId: string
  userId: string | null
  name: string
  specialty: string
  qualification: string
  registrationNo: string
  feeClinic: number // paise
  feeVideo: number // paise
  slotMinutes: number
  bio?: string
  signatureFileId?: string | null
  active: boolean
  color: string
}

export type ConsultMode = 'clinic' | 'video' | 'both'

export interface ScheduleBlock {
  id: string
  weekday: number // 0 = Sunday
  start: string // HH:mm
  end: string
  mode: ConsultMode
  slotMinutes: number
}

export interface Leave {
  id: string
  doctorId: string
  from: string // YYYY-MM-DD
  to: string
  reason?: string
}

export interface Slot {
  start: string
  end: string
  available: boolean
}

export type Gender = 'male' | 'female' | 'other'

export interface Patient {
  id: string
  clinicId: string
  name: string
  phone: string
  dob?: string | null
  ageYears?: number | null
  gender: Gender
  bloodGroup?: string | null
  allergies: string[]
  conditions: string[]
  email?: string | null
  createdAt: string
  lastVisitAt?: string | null
}

export type AppointmentStatus =
  'booked' | 'checked_in' | 'in_consultation' | 'completed' | 'no_show' | 'cancelled'
export type AppointmentType = 'clinic' | 'video'

export interface Appointment {
  id: string
  clinicId: string
  doctorId: string
  patientId: string
  start: string
  end: string
  type: AppointmentType
  status: AppointmentStatus
  source: 'online' | 'walk_in' | 'reception'
  token?: number | null
  checkedInAt?: string | null
  paymentStatus: 'unpaid' | 'paid' | 'refunded' | 'partially_refunded'
  fee: number
  consentAt?: string | null
  visitId?: string | null
  reason?: string
  createdAt: string
}

export interface AppointmentWithRefs extends Appointment {
  patient: Pick<Patient, 'id' | 'name' | 'phone' | 'gender' | 'ageYears' | 'dob' | 'allergies'>
  doctor: Pick<Doctor, 'id' | 'name' | 'specialty' | 'color'>
}

export interface Vitals {
  bpSystolic?: number | null
  bpDiastolic?: number | null
  pulse?: number | null
  tempC?: number | null
  spo2?: number | null
  weightKg?: number | null
  heightCm?: number | null
}

export interface Visit {
  id: string
  clinicId: string
  appointmentId: string | null
  patientId: string
  doctorId: string
  date: string
  vitals: Vitals
  complaints: string
  examination: string
  diagnosis: string[]
  notes: string
  status: 'draft' | 'finalised'
  followUpDate?: string | null
  updatedAt: string
}

export type FoodTiming = 'before_food' | 'after_food' | 'with_food' | 'empty_stomach' | 'any'

export interface RxItem {
  id: string
  medicine: string
  strength?: string
  form?: string
  dose: string // e.g. 1-0-1 or BD
  timing: FoodTiming
  days: number
  instructions?: string
  aiDraft?: boolean
  unmatched?: boolean
}

export interface Prescription {
  id: string
  clinicId: string
  visitId: string
  patientId: string
  doctorId: string
  version: number
  status: 'draft' | 'final' | 'superseded'
  items: RxItem[]
  advice: string
  followUpDate?: string | null
  createdAt: string
  finalisedAt?: string | null
  sentVia: { channel: 'whatsapp' | 'email'; status: 'queued' | 'sent' | 'delivered' | 'failed'; at: string }[]
}

export interface Medicine {
  id: string
  name: string
  strength: string
  form: string
  favourite?: boolean
}

export interface RxTemplate {
  id: string
  doctorId: string
  name: string
  items: Omit<RxItem, 'id'>[]
  advice: string
}

export type ReportKind = 'blood_test' | 'x_ray' | 'scan' | 'ecg' | 'prescription' | 'other'

export interface Attachment {
  id: string
  clinicId: string
  patientId: string
  visitId?: string | null
  fileId: string
  name: string
  mime: string
  size: number
  kind: ReportKind
  uploadedBy: 'staff' | 'patient'
  createdAt: string
}

export interface Payment {
  id: string
  clinicId: string
  appointmentId: string | null
  patientId: string
  amount: number
  method: 'upi' | 'card' | 'cash' | 'netbanking'
  status: 'captured' | 'failed' | 'pending'
  refundStatus: 'none' | 'partial' | 'full'
  refundedAmount: number
  gatewayRef?: string
  receiptNo?: string | null
  createdAt: string
}

export interface NotificationRow {
  id: string
  clinicId: string | null
  channel: 'whatsapp' | 'sms' | 'email'
  recipient: string
  template: string
  text: string
  otp?: string | null
  status: 'queued' | 'sent' | 'delivered' | 'failed'
  createdAt: string
}

export interface TimelineItem {
  id: string
  kind: 'visit' | 'prescription' | 'report' | 'appointment' | 'payment'
  date: string
  title: string
  subtitle?: string
  refId: string
}

export interface PatientSession {
  accessToken: string
  phone: string
  clinicId: string
  patients: Patient[]
  activePatientId: string
}

export interface ReportsSummary {
  appointments: number
  completed: number
  noShows: number
  revenue: number
  byDay: { day: string; clinic: number; video: number; revenue: number }[]
  perDoctor: {
    doctorId: string
    name: string
    appointments: number
    completed: number
    noShows: number
    revenue: number
  }[]
}

export interface PlatformClinic {
  id: string
  name: string
  city: string
  plan: PlanState
  doctors: number
  appointments30d: number
  videoCalls30d: number
  createdAt: string
}

export interface VideoQualityRow {
  clinicId: string
  clinicName: string
  calls: number
  successRate: number
  avgRttMs: number
  reconnects: number
}

export interface ApiErrorBody {
  code: string
  message: string
  requestId?: string
  fields?: Record<string, string>
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
