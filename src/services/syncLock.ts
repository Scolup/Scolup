// Un seul onglet envoie à la fois. Le verrou de l'API Web Locks est utilisé
// quand il existe ; sinon on prend un bail dans IndexedDB, dont les
// transactions sont atomiques entre onglets. Sans ce verrou, deux onglets
// pourraient publier le même instantané ou se disputer la tête de l'appareil.

import { getDB } from "./storage"

const LOCK_NAME = "scolup-cloud-sync"
const LEASE_KEY = "cloud-sync"
const LEASE_MS = 90_000
const HEARTBEAT_MS = 15_000
const WAIT_MS = 10_000
const RETRY_MS = 100

interface Lease {
  id: string
  until: number
}

const tabId = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
  byte.toString(16).padStart(2, "0")
).join("")

type Release = () => void

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function parseLease(raw: string | undefined): Lease | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (
      value &&
      typeof value === "object" &&
      typeof (value as Lease).id === "string" &&
      typeof (value as Lease).until === "number"
    ) {
      return value as Lease
    }
  } catch {
    // Bail illisible : il est considéré comme expiré.
  }
  return null
}

async function claimLease(): Promise<boolean> {
  const db = await getDB()
  const tx = db.transaction("syncLock", "readwrite")
  const store = tx.objectStore("syncLock")
  const now = Date.now()
  const current = parseLease(await store.get(LEASE_KEY))
  if (current && current.until > now && current.id !== tabId) {
    await tx.done
    return false
  }
  await store.put(
    JSON.stringify({ id: tabId, until: now + LEASE_MS } satisfies Lease),
    LEASE_KEY
  )
  await tx.done
  return true
}

async function renewLease(): Promise<void> {
  try {
    const db = await getDB()
    const tx = db.transaction("syncLock", "readwrite")
    const store = tx.objectStore("syncLock")
    const current = parseLease(await store.get(LEASE_KEY))
    if (current?.id === tabId) {
      await store.put(
        JSON.stringify({
          id: tabId,
          until: Date.now() + LEASE_MS,
        } satisfies Lease),
        LEASE_KEY
      )
    }
    await tx.done
  } catch {
    // Le bail expirera de lui-même.
  }
}

async function releaseLease(): Promise<void> {
  try {
    const db = await getDB()
    const tx = db.transaction("syncLock", "readwrite")
    const store = tx.objectStore("syncLock")
    const current = parseLease(await store.get(LEASE_KEY))
    if (current?.id === tabId) await store.delete(LEASE_KEY)
    await tx.done
  } catch {
    // Rien à libérer.
  }
}

async function tryLease(): Promise<Release | null> {
  let held: boolean
  try {
    held = await claimLease()
  } catch {
    // IndexedDB indisponible : on ne peut pas coordonner les onglets, mais
    // bloquer la synchronisation serait pire.
    return () => {}
  }
  if (!held) return null

  const heartbeat = setInterval(() => {
    void renewLease()
  }, HEARTBEAT_MS)

  return () => {
    clearInterval(heartbeat)
    void releaseLease()
  }
}

type NavigatorWithLocks = Navigator & { locks?: LockManager }

function webLocks(): LockManager | undefined {
  return (navigator as NavigatorWithLocks).locks
}

// `ifAvailable` évite toute attente interne au navigateur : si le verrou est
// pris, on nous répond tout de suite et on retente plus tard. Pas de course,
// pas de verrou oublié derrière une annulation.
function tryWebLock(): Promise<Release | null> {
  const locks = webLocks()
  if (!locks) return Promise.resolve(null)
  return new Promise((resolve) => {
    let release: Release = () => {}
    const held = new Promise<void>((done) => {
      release = done
    })
    void locks
      .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve(null)
          return
        }
        resolve(() => release())
        return held
      })
      .catch(() => resolve(null))
  })
}

export async function acquireSyncLock(): Promise<Release | null> {
  const useWebLocks = webLocks() !== undefined
  const deadline = Date.now() + WAIT_MS
  while (Date.now() < deadline) {
    const release = useWebLocks ? await tryWebLock() : await tryLease()
    if (release) return release
    await sleep(RETRY_MS)
  }
  return null
}
