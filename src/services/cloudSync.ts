// Synchronisation entre appareils, sans serveur : uniquement le cloud
// EcoleDirecte de l'élève, via Litedirecte.
//
// Principe : chaque appareil écrit UN fichier à lui (`Scolup/sync-<id>.json`)
// qui contient son état complet, déjà fusionné avec ce qu'il connaît des
// autres. À chaque passage on lit les fichiers des autres, on fusionne (règles
// commutatives, voir features/sync/merge.ts), puis on réécrit le sien si
// quelque chose a changé. Personne n'écrase le fichier d'un autre, et les
// écritures simultanées se rattrapent d'elles-mêmes au passage suivant.

import { useSyncExternalStore } from "react"
import { EdNetworkError } from "litedirecte"
import { reloadRubies } from "@/features/shop/rubies"
import { refreshQuests } from "@/features/quests/service"
import { reloadSubjects } from "@/features/subjects/store"
import {
  DOC_VERSION,
  fingerprint,
  parseDoc,
  type SyncDoc,
} from "@/features/sync/document"
import { groupByDevice, syncFileName } from "@/features/sync/files"
import { SETTINGS_SYNCED_EVENT } from "@/features/sync/keys"
import {
  ensureSyncFolder,
  listSyncFolder,
  readText,
  removeNodes,
  writeText,
} from "./cloudTransport"
import type { SyncListing } from "./cloudTransport"
import { ld } from "./litedirecte"
import { mergeIntoLocal, type Applied } from "./syncState"
import { realNow } from "./dev"
import type { SyncState } from "@/features/sync/document"
import { onDirty } from "./syncSignal"

const DEVICE_KEY = "scolup-device-id" // propre à l'appareil : jamais synchronisé
const FINGERPRINT_KEY = "scolup-sync-fingerprint"
const REV_KEY = "scolup-sync-rev"
const STALE_MS = 60 * 24 * 3600 * 1000 // un appareil muet depuis 60 j est oublié
const DEBOUNCE_MS = 1500
const MAX_PASSES = 3
const STARTUP_RETRY_MS = 3000

function browserOffline(): boolean {
  try {
    return navigator.onLine === false
  } catch {
    return false
  }
}

function encodeBase64(text: string): string {
  return btoa(text)
}

function decodeBase64(text: string): string {
  try {
    return atob(text)
  } catch {
    // Si ce n'est pas du base64 valide (fichier ancien), on renvoie tel quel
    // pour tenter un parsing JSON direct.
    return text
  }
}

let memoryDeviceId: string | null = null

function deviceId(): string {
  try {
    const stored = localStorage.getItem(DEVICE_KEY)
    if (stored && /^[a-z0-9]{8,32}$/.test(stored)) return stored
  } catch {
    // localStorage indisponible : on se rabat sur la mémoire.
  }
  if (!memoryDeviceId) {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    memoryDeviceId = Array.from(bytes, (b) =>
      b.toString(16).padStart(2, "0")
    ).join("")
  }
  try {
    localStorage.setItem(DEVICE_KEY, memoryDeviceId)
  } catch {
    // Sans stockage, l'appareil aura un nouvel id à chaque lancement.
  }
  return memoryDeviceId
}

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Pire cas : on renverra le fichier une fois de trop.
  }
}

// ---- État visible (pour une future ligne « dernière synchro » dans les réglages)

export interface SyncStatus {
  state: "idle" | "syncing" | "error"
  lastSync: number | null
  error?: string
  // "done" dès que le premier passage a donné un résultat, même en cas d'échec.
  startup: "pending" | "done"
  // Cloud injoignable : la boutique et les quêtes restent fermées pour ne pas
  // afficher un état local qui n'a pas été fusionné.
  offline: boolean
}

let status: SyncStatus = {
  state: "idle",
  lastSync: null,
  startup: "pending",
  offline: browserOffline(),
}
const statusListeners = new Set<() => void>()

function updateStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  for (const listener of statusListeners) listener()
}

export function getSyncStatus(): SyncStatus {
  return status
}

export function onSyncStatus(listener: () => void): () => void {
  statusListeners.add(listener)
  return () => statusListeners.delete(listener)
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(onSyncStatus, getSyncStatus, getSyncStatus)
}

let startupRetry: ReturnType<typeof setTimeout> | undefined

function clearStartupRetry(): void {
  if (startupRetry === undefined) return
  clearTimeout(startupRetry)
  startupRetry = undefined
}

function scheduleStartupRetry(): void {
  if (startupRetry !== undefined) return
  startupRetry = setTimeout(() => {
    startupRetry = undefined
    void syncNow()
  }, STARTUP_RETRY_MS)
}

function isAuthRequired(): boolean {
  try {
    return ld.sync.getState().state === "auth-required"
  } catch {
    return false
  }
}

// Un échec réseau ou une session expirée ne permettent pas de fusionner le
// cloud : on ouvre l'app en mode dégradé plutôt que de rester bloqué.
function isOfflineFailure(error: unknown): boolean {
  if (browserOffline()) return true
  if (error instanceof EdNetworkError) return true
  return isAuthRequired()
}

// ---- Un passage ---------------------------------------------------------------

function applyToUi(applied: Applied, state: SyncState): void {
  if (applied.wallet) void reloadRubies()
  if (applied.quests) refreshQuests()
  if (applied.subjects) void reloadSubjects()
  if (applied.settings.length > 0) {
    for (const key of applied.settings) {
      try {
        localStorage.setItem(
          `scolup:${key}`,
          JSON.stringify(state.settings[key].v)
        )
      } catch {
        // Le miroir est facultatif : la valeur est déjà en base.
      }
    }
    window.dispatchEvent(new Event(SETTINGS_SYNCED_EVENT))
  }
}

async function runOnce(): Promise<"family" | void> {
  if (!(await ld.auth.loadSession())) {
    return
  }
  if (ld.auth.isFamilyAccount()) return "family"

  const account = ld.auth.getAccount()
  if (!account) {
    return
  }
  const accountId = String(account.id)
  const me = deviceId()

  const listing = await listSyncFolder()
  if (!listing) {
    return
  }
  const groups = groupByDevice(listing.files)

  // 1. Lire les autres appareils. Un fichier illisible est ignoré, jamais fatal.
  const peers: SyncDoc[] = []
  const stale: SyncListing["files"] = []
  await Promise.all(
    [...groups].map(async ([id, nodes]) => {
      if (id === me) return
      try {
        const text = await readText(nodes[0])
        const doc = parseDoc(decodeBase64(text))
        if (!doc) {
          return
        }
        if (doc.deviceId !== id || doc.accountId !== accountId) {
          return
        }
        if (realNow() - doc.savedAt > STALE_MS) {
          stale.push(...nodes)
        } else {
          peers.push(doc)
        }
      } catch (e) {
        console.warn("[sync] peer", id, "read error:", e)
      }
    })
  )

  // 2. Fusionner dans la base locale (une seule transaction).
  const { state, applied } = await mergeIntoLocal(peers)
  applyToUi(applied, state)

  // 3. Réécrire NOTRE fichier si l'état a changé depuis le dernier envoi.
  const own = groups.get(me) ?? []
  const print = fingerprint(state)
  const lastPrint = readStored(FINGERPRINT_KEY)
  if (print !== lastPrint || own.length === 0) {
    const rev = Number(readStored(REV_KEY) ?? 0) + 1
    const doc: SyncDoc = {
      v: DOC_VERSION,
      accountId,
      deviceId: me,
      rev,
      savedAt: realNow(),
      ...state,
    }
    const folder = await ensureSyncFolder(listing)
    await writeText(
      encodeBase64(JSON.stringify(doc)),
      syncFileName(me),
      folder,
      own[0]
    )
    writeStored(FINGERPRINT_KEY, print)
    writeStored(REV_KEY, String(rev))
    // Doublons de NOTRE fichier uniquement : ceux des autres sont à eux.
    await removeNodes(own.slice(1)).catch(() => {})
  }

  // 4. Oublier les appareils muets depuis longtemps (leur état est déjà fondu
  // dans les fichiers des appareils actifs).
  await removeNodes(stale).catch(() => {})
}

function completeWithoutCloud(): void {
  clearStartupRetry()
  updateStatus({
    state: "idle",
    error: undefined,
    lastSync: null,
    startup: "done",
    offline: browserOffline(),
  })
}

let running = false
let again = false

export async function syncNow(): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  updateStatus({ state: "syncing", error: undefined })
  try {
    if (browserOffline()) {
      updateStatus({ state: "idle", startup: "done", offline: true })
      return
    }
    for (let pass = 0; pass < MAX_PASSES; pass++) {
      again = false
      if ((await runOnce()) === "family") {
        completeWithoutCloud()
        return
      }
      if (!again) break
    }
    clearStartupRetry()
    updateStatus({
      state: "idle",
      lastSync: realNow(),
      startup: "done",
      offline: false,
    })
  } catch (error) {
    // La première tentative peut échouer alors que le navigateur est en ligne.
    // On affiche l'app et, pour ces erreurs, on retente une fois en arrière-plan.
    const message = error instanceof Error ? error.message : String(error)
    const offline = isOfflineFailure(error)
    const firstPass = status.startup === "pending"
    console.error("[sync] syncNow error:", message)
    updateStatus({
      state: "error",
      error: message,
      offline: offline || firstPass || status.offline,
      startup: "done",
    })
    if (!offline && firstPass) scheduleStartupRetry()
  } finally {
    running = false
  }
}

// ---- Déclencheurs ---------------------------------------------------------------

// Démarre la synchronisation : un passage au lancement, un après chaque
// écriture locale (anti-rebond), un au retour du réseau.
export function startCloudSync(): (() => void) | undefined {
  if (ld.auth.isFamilyAccount()) {
    completeWithoutCloud()
    return
  }
  clearStartupRetry()
  updateStatus({ startup: "pending", offline: browserOffline() })
  let timer: ReturnType<typeof setTimeout> | undefined
  const schedule = (delay: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), delay)
  }
  const offDirty = onDirty(() => {
    schedule(DEBOUNCE_MS)
  })
  const onOnline = () => {
    schedule(0)
  }
  // Dès la coupure, on ferme boutique et quêtes : leur état local n'est plus
  // garanti. Le prochain passage réussi les rouvrira.
  const onOffline = () => {
    updateStatus({ offline: true })
  }
  window.addEventListener("online", onOnline)
  window.addEventListener("offline", onOffline)
  // Immédiatement au lancement : le splash attend ce premier passage.
  schedule(0)
  return () => {
    clearTimeout(timer)
    clearStartupRetry()
    offDirty()
    window.removeEventListener("online", onOnline)
    window.removeEventListener("offline", onOffline)
  }
}

// Au retour au premier plan (déjà espacé de 60 s par useForegroundRefresh).
export function requestSync(): void {
  if (ld.auth.isFamilyAccount() || isAuthRequired()) return
  void syncNow()
}
