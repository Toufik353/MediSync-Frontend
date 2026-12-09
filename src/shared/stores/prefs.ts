import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/** UI preferences only (A4). Never put patient data here: this one is persisted to localStorage. */
interface Prefs {
  sidebarCollapsed: boolean
  activeDoctorId: string | 'all'
  toggleSidebar: () => void
  setActiveDoctor: (id: string | 'all') => void
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      activeDoctorId: 'all',
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setActiveDoctor: (activeDoctorId) => set({ activeDoctorId }),
    }),
    // Per tab, like the session: reception, doctor and admin tabs side by side each keep their own queue filter.
    { name: 'medisync-ui-prefs', storage: createJSONStorage(() => sessionStorage) },
  ),
)
