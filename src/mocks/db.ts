import { clinicDay } from '@/shared/lib/utils'
import { createSeed, DB_VERSION, type Db } from './seed'

/**
 * The mock backend's database. It is kept in localStorage (dummy data only) so that two browser tabs,
 * say reception and the doctor, or the doctor and the patient, see the same clinic. Every request loads
 * it fresh and saves it back, which is how a real server would behave across tabs.
 */
const KEY = 'medisync-mock-db'

export function loadDb(): Db {
  const raw = localStorage.getItem(KEY)
  if (raw) {
    try {
      const db = JSON.parse(raw) as Db
      // A new day brings fresh demo data, so today's queue and the coming week stay current.
      if (db.version === DB_VERSION && db.seedDay === clinicDay()) return db
    } catch {
      /* fall through to reseed */
    }
  }
  const db = createSeed()
  saveDb(db)
  return db
}

export function saveDb(db: Db) {
  localStorage.setItem(KEY, JSON.stringify(db))
}

export function resetDb() {
  const db = createSeed()
  saveDb(db)
  return db
}

export function tx<T>(fn: (db: Db) => T): T {
  const db = loadDb()
  const out = fn(db)
  saveDb(db)
  return out
}
