export type OriginalStore = {
  put(id: string, blob: Blob): Promise<void>
  get(id: string): Promise<Blob | null>
}

export function memoryStore(): OriginalStore {
  const saved = new Map<string, Blob>()
  return {
    async put(id, blob) {
      if (saved.has(id)) return
      saved.set(id, blob.slice())
    },
    async get(id) {
      const blob = saved.get(id)
      return blob ? blob.slice() : null
    },
  }
}

export function idbStore(): OriginalStore {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("studio", 1)
      request.onupgradeneeded = () => request.result.createObjectStore("originals")
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })

  const read = async (id: string) => {
    const db = await open()
    return new Promise<Blob | null>((resolve, reject) => {
      const request = db.transaction("originals").objectStore("originals").get(id)
      request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null)
      request.onerror = () => reject(request.error)
    })
  }

  return {
    async put(id, blob) {
      if (await read(id)) return
      const db = await open()
      await new Promise<void>((resolve, reject) => {
        const request = db.transaction("originals", "readwrite").objectStore("originals").put(blob, id)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      })
    },
    get: read,
  }
}
