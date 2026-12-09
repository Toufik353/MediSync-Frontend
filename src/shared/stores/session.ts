import { create } from 'zustand'
import type { Patient, StaffUser } from '@/shared/api/types'

/**
 * Session lives in memory only (A2). The refresh token is an httpOnly cookie the backend sets;
 * on reload the app calls /auth/refresh to get a new access token. Nothing auth-related in localStorage.
 */
interface StaffSession {
  accessToken: string | null
  user: StaffUser | null
  locked: boolean
  setStaff: (token: string, user: StaffUser) => void
  setToken: (token: string) => void
  setLocked: (locked: boolean) => void
  clearStaff: () => void
}

export const useStaffSession = create<StaffSession>((set) => ({
  accessToken: null,
  user: null,
  locked: false,
  setStaff: (accessToken, user) => set({ accessToken, user, locked: false }),
  setToken: (accessToken) => set({ accessToken }),
  setLocked: (locked) => set({ locked }),
  clearStaff: () => set({ accessToken: null, user: null, locked: false }),
}))

interface PatientSessionState {
  accessToken: string | null
  phone: string | null
  clinicId: string | null
  patients: Patient[]
  activePatientId: string | null
  setPatient: (s: {
    accessToken: string
    phone: string
    clinicId: string
    patients: Patient[]
    activePatientId: string
  }) => void
  setActivePatient: (id: string) => void
  setPatientToken: (token: string) => void
  clearPatient: () => void
}

export const usePatientSession = create<PatientSessionState>((set) => ({
  accessToken: null,
  phone: null,
  clinicId: null,
  patients: [],
  activePatientId: null,
  setPatient: (s) => set(s),
  setActivePatient: (activePatientId) => set({ activePatientId }),
  setPatientToken: (accessToken) => set({ accessToken }),
  clearPatient: () =>
    set({ accessToken: null, phone: null, clinicId: null, patients: [], activePatientId: null }),
}))
