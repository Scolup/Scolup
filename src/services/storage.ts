import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import type { Wallet } from "@/features/shop/wallet"
import { isSyncedSetting } from "@/features/sync/keys"
import { markDirty } from "./syncSignal"

export interface SubjectRecord {
  id: string
  code?: string
  name: string
  customName?: string
  customColor?: string
  coef?: number
  updatedAt?: number // ms, posé à chaque personnalisation : sert à la synchronisation
}

interface ScolupDB extends DBSchema {
  settings: {
    key: string
    value: string | boolean
  }
  subjects: {
    key: string
    value: SubjectRecord
  }
  // "wallet" holds the Wallet (see features/shop/wallet.ts). The old keys
  // "rubies", "pending", "owned", "weekly" are only read once, to migrate.
  shop: {
    key: string
    value: Wallet | number | string
  }
  quests: {
    key: string
    value: string
  }
  // Horodatage (ms) de chaque réglage synchronisé, clé "s:<réglage>".
  meta: {
    key: string
    value: number
  }
}

let dbPromise: Promise<IDBPDatabase<ScolupDB>> | null = null

export async function getDB(): Promise<IDBPDatabase<ScolupDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ScolupDB>("scolup", 6, {
      blocked() {
        window.dispatchEvent(new Event("scolup:storage-blocked"))
      },
      blocking(_version, _nextVersion, event) {
        // Release the handle so another tab can complete its upgrade.
        const db = event.target as IDBDatabase
        db.close()
        dbPromise = null
      },
      terminated() {
        dbPromise = null
      },
      upgrade(db, oldVersion) {
        if (oldVersion < 1) db.createObjectStore("settings")
        else if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings")
        }
        if (oldVersion < 2 && !db.objectStoreNames.contains("subjects")) {
          db.createObjectStore("subjects")
        }
        if (oldVersion < 4 && !db.objectStoreNames.contains("shop")) {
          db.createObjectStore("shop")
        }
        if (oldVersion < 5 && !db.objectStoreNames.contains("quests")) {
          db.createObjectStore("quests")
        }
        if (oldVersion < 6 && !db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta")
        }
      },
    }).catch((error: unknown) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

export async function setSetting(
  key: string,
  value: string | boolean
): Promise<void> {
  if (!isSyncedSetting(key)) {
    cacheSetting(key, value)
    const db = await getDB()
    await db.put("settings", value, key)
    return
  }
  await setSyncedSettings({ [key]: value })
}

function cacheSetting(key: string, value: string | boolean) {
  try {
    localStorage.setItem(`scolup:${key}`, JSON.stringify(value))
  } catch {
    // Le miroir est facultatif : la valeur est aussi écrite en base.
  }
}

export async function setSyncedSettings(
  values: Record<string, string | boolean>,
  timestamp = Date.now()
): Promise<void> {
  const entries = Object.entries(values)
  for (const [key, value] of entries) {
    cacheSetting(key, value)
  }
  const db = await getDB()
  const tx = db.transaction(["settings", "meta"], "readwrite")
  const settings = tx.objectStore("settings")
  const meta = tx.objectStore("meta")
  await Promise.all([
    ...entries.flatMap(([key, value]) => [
      settings.put(value, key),
      meta.put(timestamp, `s:${key}`),
    ]),
    tx.done,
  ])
  markDirty()
}

export async function getSetting(
  key: string
): Promise<string | boolean | undefined> {
  const db = await getDB()
  return db.get("settings", key)
}

export function getSettingSync(key: string): string | boolean | undefined {
  try {
    const raw = localStorage.getItem(`scolup:${key}`)
    if (raw === null) return undefined
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "string" || typeof parsed === "boolean"
      ? parsed
      : undefined
  } catch {
    return undefined
  }
}

export async function readLastSeen(key: string): Promise<number> {
  const stored = await getSetting(`seen:${key}`)
  const parsed = typeof stored === "string" ? Number(stored) : 0
  return Number.isFinite(parsed) ? parsed : 0
}

export async function markSeen(key: string): Promise<void> {
  await setSetting(`seen:${key}`, String(Date.now()))
}

// Wipes every trace of Scolup data from the device (preferences, rubies,
// quests...), called on logout so the next account on this browser starts
// clean. It clears every object store rather than a fixed list, so a store
// added later is wiped too without having to remember this function. The
// cloud copy is untouched: it restores the data at the next login.
export async function clearAllData(): Promise<void> {
  const db = await getDB()
  await Promise.all(Array.from(db.objectStoreNames, (name) => db.clear(name)))
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("scolup:")) localStorage.removeItem(key)
    }
  } catch {
    // localStorage indisponible : il n'y a rien à effacer.
  }
}
