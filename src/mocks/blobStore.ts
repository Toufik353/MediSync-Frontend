/** Mock "S3": uploaded files are stored as blobs in IndexedDB, keyed by file id. */
const DB = 'medisync-mock-s3'
const STORE = 'files'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function putBlob(id: string, blob: Blob) {
  const db = await open()
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction(STORE, 'readwrite')
    t.objectStore(STORE).put(blob, id)
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

export async function getBlob(id: string): Promise<Blob | null> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(id)
    req.onsuccess = () => resolve((req.result as Blob) ?? null)
    req.onerror = () => reject(req.error)
  })
}

export async function clearBlobs() {
  const db = await open()
  await new Promise<void>((resolve) => {
    const t = db.transaction(STORE, 'readwrite')
    t.objectStore(STORE).clear()
    t.oncomplete = () => resolve()
  })
}
