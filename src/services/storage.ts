import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import type { Wallet } from "@/features/shop/wallet"
import { isSyncedSetting } from "@/features/sync/keys"
import { realNow } from "./dev"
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
  try {
    localStorage.setItem(`scolup:${key}`, JSON.stringify(value))
  } catch {
    // Le miroir localStorage est facultatif : la valeur est aussi écrite en base juste après.
  }
  const db = await getDB()
  if (!isSyncedSetting(key)) {
    await db.put("settings", value, key)
    return
  }
  const tx = db.transaction(["settings", "meta"], "readwrite")
  await Promise.all([
    tx.objectStore("settings").put(value, key),
    tx.objectStore("meta").put(realNow(), `s:${key}`),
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
  await setSetting(`seen:${key}`, String(realNow()))
}

// Clear shared data at sign-out. Family wallets, quests and preferences are
// keyed by the family account because they cannot be restored from Cloud.
export async function clearAllData(): Promise<void> {
  const db = await getDB()
  await Promise.all(
    Array.from(db.objectStoreNames, async (name) => {
      if (name !== "shop" && name !== "quests" && name !== "settings")
        return db.clear(name)
      const tx = db.transaction(name, "readwrite")
      const keys = await tx.store.getAllKeys()
      await Promise.all(
        keys
          .filter((key) => !key.startsWith("family:"))
          .map((key) => tx.store.delete(key))
      )
      await tx.done
    })
  )
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("scolup:") && !key.startsWith("scolup:family:"))
        localStorage.removeItem(key)
    }
  } catch {
    // localStorage indisponible : il n'y a rien à effacer.
  }
}
