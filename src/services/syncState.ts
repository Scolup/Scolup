// Lecture et fusion de l'état local synchronisable, dans UNE transaction
// IndexedDB : lire, fusionner et écrire sans qu'une action de l'utilisateur
// (achat, quête...) puisse s'intercaler et être écrasée.

import { cleanChaletCosmetics } from "@/features/advent/chaletRewards"
import {
  JOSE_CHRISTMAS_HAT,
  NEW_YEAR_THEME,
  NEW_YEAR_THEME_ITEM,
} from "@/features/shop/decoThemes"
import { inventoryUsageKey } from "@/features/shop/inventoryHistory"
import { parseProgress } from "@/features/quests/migration"
import {
  LEDGER_KEY,
  LEGACY_REWARDED_KEY,
  PROGRESS_KEY,
  SEEN_GRADES_KEY,
} from "@/features/quests/constants"
import type { Ledger } from "@/features/quests/schoolEvents"
import { readWallet, writeWallet } from "@/features/shop/walletStore"
import { mergeStates, type SyncState } from "@/features/sync/document"
import { isSyncedSetting } from "@/features/sync/keys"
import { canonical, type SyncedSetting } from "@/features/sync/merge"
import { getDB, type SubjectRecord } from "./storage"

export interface Applied {
  settings: string[] // réglages modifiés
  subjects: boolean
  wallet: boolean
  quests: boolean
}

function readJson<T>(raw: unknown, fallback: T): T {
  try {
    if (typeof raw !== "string") return fallback
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? (parsed as T) : fallback
  } catch {
    return fallback
  }
}

function withoutChaletPreview(state: SyncState): SyncState {
  const wallet = cleanChaletCosmetics(state.wallet)
  const settings = { ...state.settings }
  const cosmetics = [
    {
      itemId: NEW_YEAR_THEME_ITEM,
      setting: "deco-theme",
      value: NEW_YEAR_THEME,
      kind: "theme",
    },
    {
      itemId: JOSE_CHRISTMAS_HAT,
      setting: "jose-accessory",
      value: JOSE_CHRISTMAS_HAT,
      kind: "accessory",
    },
  ] as const
  for (const { itemId, setting, value, kind } of cosmetics) {
    if (itemId in wallet.spent) continue
    if (settings[setting]?.v === value) delete settings[setting]
    delete settings[inventoryUsageKey(kind, value)]
  }
  return { ...state, settings, wallet }
}

// Fusionne les états distants dans la base locale et renvoie l'état obtenu.
// Les anciens cadeaux de test sont nettoyés même en l'absence de fichier distant.
export async function mergeIntoLocal(
  remotes: SyncState[]
): Promise<{ state: SyncState; applied: Applied }> {
  const db = await getDB()
  const tx = db.transaction(
    ["settings", "meta", "subjects", "shop", "quests"],
    "readwrite"
  )
  const settingsStore = tx.objectStore("settings")
  const metaStore = tx.objectStore("meta")
  const subjectsStore = tx.objectStore("subjects")
  const shopStore = tx.objectStore("shop")
  const questsStore = tx.objectStore("quests")

  // ---- Lecture
  const settings: Record<string, SyncedSetting> = {}
  const settingKeys = (await settingsStore.getAllKeys()).filter(
    (key): key is string => typeof key === "string" && isSyncedSetting(key)
  )
  await Promise.all(
    settingKeys.map(async (key) => {
      const [v, t] = await Promise.all([
        settingsStore.get(key),
        metaStore.get(`s:${key}`),
      ])
      if (typeof v === "string" || typeof v === "boolean") {
        settings[key] = { v, t: t ?? 0 }
      }
    })
  )
  const subjects: Record<string, SubjectRecord> = {}
  for (const entry of await subjectsStore.getAll()) subjects[entry.id] = entry

  const seenRaw = readJson<unknown>(
    await questsStore.get(SEEN_GRADES_KEY),
    null
  )
  const localWallet = await readWallet((key) => shopStore.get(key))
  const local: SyncState = {
    settings,
    subjects,
    wallet: localWallet,
    quests: {
      progress: parseProgress(
        await questsStore.get(PROGRESS_KEY),
        await questsStore.get(LEGACY_REWARDED_KEY)
      ),
      ledger: readJson<Ledger>(await questsStore.get(LEDGER_KEY), {}),
      seenGrades: Array.isArray(seenRaw)
        ? seenRaw.filter((k): k is string => typeof k === "string")
        : null,
    },
  }

  // ---- Fusion
  // Nettoyer chaque fichier avant l'union empêche une ancienne copie de
  // réintroduire un cadeau de test ou de l'associer à une invitation réelle.
  const merged = remotes.reduce(
    (state, remote) => mergeStates(state, withoutChaletPreview(remote)),
    withoutChaletPreview(local)
  )

  // ---- Écriture : seulement ce qui a changé
  const applied: Applied = {
    settings: [],
    subjects: false,
    wallet: false,
    quests: false,
  }
  await Promise.all(
    Object.keys(local.settings)
      .filter((key) => !(key in merged.settings))
      .map(async (key) => {
        await settingsStore.delete(key)
        await metaStore.delete(`s:${key}`)
        applied.settings.push(key)
      })
  )
  await Promise.all(
    Object.entries(merged.settings).map(async ([key, entry]) => {
      const before = local.settings[key]
      if (before && before.t === entry.t && before.v === entry.v) return
      await settingsStore.put(entry.v, key)
      await metaStore.put(entry.t, `s:${key}`)
      applied.settings.push(key)
    })
  )
  await Promise.all(
    Object.entries(merged.subjects).map(async ([id, entry]) => {
      if (canonical(local.subjects[id]) === canonical(entry)) return
      await subjectsStore.put(entry, id)
      applied.subjects = true
    })
  )
  if (canonical(local.wallet) !== canonical(merged.wallet)) {
    await writeWallet(shopStore, merged.wallet)
    applied.wallet = true
  }
  const questParts: [string, unknown, unknown][] = [
    [PROGRESS_KEY, local.quests.progress, merged.quests.progress],
    [LEDGER_KEY, local.quests.ledger, merged.quests.ledger],
    [SEEN_GRADES_KEY, local.quests.seenGrades, merged.quests.seenGrades],
  ]
  await Promise.all(
    questParts.map(async ([key, before, after]) => {
      if (canonical(before) === canonical(after)) return
      await questsStore.put(JSON.stringify(after), key)
      applied.quests = true
    })
  )

  await tx.done
  return { state: merged, applied }
}
