// Synchronisation entre appareils, sans serveur : uniquement le cloud
// EcoleDirecte de l'élève, via Litedirecte.
//
// Chaque appareil publie un instantané immuable de son état complet, déjà
// fusionné avec ce qu'il connaît des autres (`sync-v2-<id>-snap-<hash>.json`),
// puis une tête qui pointe dessus (`sync-v2-<id>-head-<rev>-<hash>.json`).
// Les fichiers déjà lus ne sont pas retéléchargés tant qu'ils n'ont pas
// changé. Les instantanés ne sont jamais écrasés : une panne laisse toujours
// l'ancienne tête valide en place.
//
// Les règles de fusion restent dans features/sync/merge.ts et sont
// commutatives : l'ordre des passages, des lectures ou des renvois ne change
// jamais le résultat final.

import { useSyncExternalStore } from "react"
import { EdNetworkError } from "litedirecte"
import { reloadRubies } from "@/features/shop/rubies"
import { refreshQuests } from "@/features/quests/service"
import { reloadSubjects } from "@/features/subjects/store"
import { fingerprint, type SyncState } from "@/features/sync/document"
import { SETTINGS_SYNCED_EVENT } from "@/features/sync/keys"
import { listSyncFolder } from "./cloudTransport"
import { ld } from "./litedirecte"
import { mergeIntoLocal, type Applied } from "./syncState"
import { acquireSyncLock } from "./syncLock"
import { mirrorLegacyState } from "./syncMigration"
import { emptySyncMeta, readSyncMeta, writeSyncMeta } from "./syncMeta"
import { cleanupV2Files, publishV2Snapshot, readRemoteSync } from "./syncV2"
import { onDirty } from "./syncSignal"

const DEVICE_KEY = "scolup-device-id" // propre à l'appareil : jamais synchronisé
const DEBOUNCE_MS = 1500
const MAX_PASSES = 3
const INITIAL_RETRY_MS = 3000
const MAX_RETRY_MS = 60_000
const MAX_RETRIES = 5

function browserOffline(): boolean {
  try {
    return navigator.onLine === false
  } catch {
    return false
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

// Repart pour un premier passage : l'app se remasque jusqu'au prochain
// résultat (lancement, retour d'onboarding, reconnexion).
export function beginStartupSync(): void {
  clearRetry()
  retryAttempt = 0
  updateStatus({ startup: "pending", offline: browserOffline() })
}

let retryTimer: ReturnType<typeof setTimeout> | undefined
let retryAttempt = 0

function clearRetry(): void {
  if (retryTimer === undefined) return
  clearTimeout(retryTimer)
  retryTimer = undefined
}

function scheduleRetry(): void {
  if (retryTimer !== undefined || retryAttempt >= MAX_RETRIES) return
  retryAttempt += 1
  const delay = Math.min(
    MAX_RETRY_MS,
    INITIAL_RETRY_MS * 2 ** (retryAttempt - 1)
  )
  retryTimer = setTimeout(() => {
    retryTimer = undefined
    void syncNow()
  }, delay)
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

async function runOnce(): Promise<void> {
  if (!(await ld.auth.loadSession())) {
    throw new Error("sync: session indisponible")
  }
  const account = ld.auth.getAccount()
  if (!account) {
    throw new Error("sync: compte indisponible")
  }
  const accountId = String(account.id)
  const me = deviceId()
  const stored = await readSyncMeta(accountId)
  const meta = stored ?? emptySyncMeta(accountId, me)

  const listing = await listSyncFolder()
  if (!listing) throw new Error("sync: cloud EcoleDirecte introuvable")

  // Une seule source par appareil (v2 si possible, sinon v1), lue en parallèle.
  // Une tête déjà vue n'est pas retéléchargée.
  const remote = await readRemoteSync(listing, me, accountId, meta.seen)

  // Fusion dans une seule transaction IndexedDB : une action de l'utilisateur
  // ne peut pas s'intercaler au milieu d'une lecture puis d'une écriture.
  const { state, applied } = await mergeIntoLocal(remote.states)
  applyToUi(applied, state)

  const print = fingerprint(state)
  const ownRev = Math.max(
    meta.rev,
    remote.baseHeads[me] ?? 0,
    remote.maxHeadRevs[me] ?? 0
  )
  const publish = !remote.ownHeadReadable || print !== meta.fingerprint
  const now = Date.now()
  let legacyFingerprint = meta.legacyFingerprint
  let lastMeta = meta
  const seen = {
    ...meta.seen,
    ...Object.fromEntries(
      Object.entries(remote.seen).map(([id, source]) => [
        id,
        { ...meta.seen[id], ...source },
      ])
    ),
  }

  if (publish) {
    const rev = ownRev + 1
    const published = await publishV2Snapshot(
      listing,
      me,
      accountId,
      state,
      remote.baseHeads,
      rev
    )
    lastMeta = {
      ...meta,
      accountId,
      deviceId: me,
      rev,
      fingerprint: print,
      hash: published.hash,
      headName: published.headName,
      migratedAt: meta.migratedAt ?? now,
      lastSyncAt: now,
      seen,
    }
    lastMeta.seen[me] = { ...seen[me], head: published.headName }
    // Le nettoyage est un bonus : une erreur ici ne doit pas faire échouer un
    // passage dont la tête est déjà publiée et vérifiée.
    await cleanupV2Files(me, published.headName, published.snapshotName).catch(
      (error: unknown) => console.warn("[sync] cleanup:", error)
    )
  } else {
    lastMeta = {
      ...meta,
      accountId,
      deviceId: me,
      rev: ownRev,
      lastSyncAt: now,
      migratedAt: meta.migratedAt ?? now,
      seen,
    }
  }

  // Miroir legacy : il permet aux appareils pas encore mis à jour de continuer
  // à lire cet appareil. Il n'est réécrit que si son contenu a changé.
  if (legacyFingerprint !== print) {
    try {
      const token = await mirrorLegacyState(
        listing,
        me,
        accountId,
        state,
        lastMeta.rev
      )
      legacyFingerprint = print
      lastMeta.seen[me] = { ...lastMeta.seen[me], legacy: token }
    } catch (error) {
      console.warn("[sync] legacy mirror:", error)
    }
  }

  await writeSyncMeta({ ...lastMeta, legacyFingerprint })
}

let running = false
let again = false

export async function syncNow(): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  clearRetry()
  updateStatus({ state: "syncing", error: undefined })
  try {
    if (browserOffline()) {
      updateStatus({ state: "idle", startup: "done", offline: true })
      return
    }

    // Un seul onglet écrit dans le cloud à la fois. Les autres onglets
    // n'insistent pas : le prochain signal « dirty » ou retour au premier
    // plan relancera un passage.
    const release = await acquireSyncLock()
    if (!release) {
      updateStatus({ state: "idle", startup: "done" })
      return
    }
    try {
      for (let pass = 0; pass < MAX_PASSES; pass++) {
        again = false
        await runOnce()
        if (!again) break
      }
      retryAttempt = 0
      clearRetry()
      updateStatus({
        state: "idle",
        lastSync: Date.now(),
        startup: "done",
        offline: false,
      })
    } finally {
      release()
    }
  } catch (error) {
    // La première tentative peut échouer alors que le navigateur est en ligne.
    // On affiche l'app puis on retente avec un délai qui grandit.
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
    if (!offline) scheduleRetry()
  } finally {
    running = false
  }
}

// ---- Déclencheurs ---------------------------------------------------------------

// Démarre la synchronisation : un passage au lancement, un après chaque
// écriture locale (anti-rebond), un au retour du réseau.
export function startCloudSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const schedule = (delay: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), delay)
  }
  const offDirty = onDirty(() => {
    schedule(DEBOUNCE_MS)
  })
  const onOnline = () => {
    retryAttempt = 0
    clearRetry()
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
    clearRetry()
    offDirty()
    window.removeEventListener("online", onOnline)
    window.removeEventListener("offline", onOffline)
  }
}

// Au retour au premier plan (déjà espacé de 60 s par useForegroundRefresh).
export function requestSync(): void {
  if (isAuthRequired()) return
  void syncNow()
}
