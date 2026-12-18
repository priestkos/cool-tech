export interface GalleryEntry {
  id: string
  createdAt: string
  modelId: string
  prompt: string
  seed: number
  width: number
  height: number
  steps: number
  guidance: number
  timingMs: number | null
  png: Blob
}

export interface GalleryDb {
  list(): Promise<GalleryEntry[]>
  put(entry: Omit<GalleryEntry, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): Promise<GalleryEntry>
  delete(id: string): Promise<void>
  clear(): Promise<void>
}

const DB_NAME = 'diffusers-browser-lab'
const STORE = 'gallery'

export class MemoryGalleryDb implements GalleryDb {
  private entries: GalleryEntry[] = []

  async list(): Promise<GalleryEntry[]> {
    return [...this.entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async put(entry: Omit<GalleryEntry, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): Promise<GalleryEntry> {
    const full: GalleryEntry = {
      id: entry.id ?? crypto.randomUUID(),
      createdAt: entry.createdAt ?? new Date().toISOString(),
      modelId: entry.modelId,
      prompt: entry.prompt,
      seed: entry.seed,
      width: entry.width,
      height: entry.height,
      steps: entry.steps,
      guidance: entry.guidance,
      timingMs: entry.timingMs,
      png: entry.png,
    }
    this.entries = [full, ...this.entries.filter((e) => e.id !== full.id)]
    return full
  }

  async delete(id: string): Promise<void> {
    this.entries = this.entries.filter((e) => e.id !== id)
  }

  async clear(): Promise<void> {
    this.entries = []
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onerror = () => reject(req.error ?? new Error('indexedDB.open failed'))
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
  })
}

export class IndexedDbGallery implements GalleryDb {
  async list(): Promise<GalleryEntry[]> {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const store = tx.objectStore(STORE)
      const req = store.getAll()
      req.onerror = () => reject(req.error ?? new Error('getAll failed'))
      req.onsuccess = () => {
        const rows = (req.result as GalleryEntry[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        resolve(rows)
      }
    })
  }

  async put(entry: Omit<GalleryEntry, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): Promise<GalleryEntry> {
    const full: GalleryEntry = {
      id: entry.id ?? crypto.randomUUID(),
      createdAt: entry.createdAt ?? new Date().toISOString(),
      modelId: entry.modelId,
      prompt: entry.prompt,
      seed: entry.seed,
      width: entry.width,
      height: entry.height,
      steps: entry.steps,
      guidance: entry.guidance,
      timingMs: entry.timingMs,
      png: entry.png,
    }
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('put failed'))
      tx.objectStore(STORE).put(full)
    })
    return full
  }

  async delete(id: string): Promise<void> {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('delete failed'))
      tx.objectStore(STORE).delete(id)
    })
  }

  async clear(): Promise<void> {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('clear failed'))
      tx.objectStore(STORE).clear()
    })
  }
}

export function createGalleryDb(): GalleryDb {
  if (typeof indexedDB === 'undefined') return new MemoryGalleryDb()
  return new IndexedDbGallery()
}