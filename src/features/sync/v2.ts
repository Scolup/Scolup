// Protocole de synchronisation v2 : un instantané immuable par appareil et un
// petit fichier « tête » qui pointe vers le dernier instantané. Le nom de la
// tête contient déjà le préfixe du hash, donc un appareil n'a pas besoin de la
// télécharger pour savoir quel instantané lire.
//
// Pur : pas de React, pas d'IndexedDB, pas de réseau.

import { canonical } from "./merge"
import { parseSyncState, type SyncState } from "./document"

export const SYNC_V2 = 2
export const HASH_PREFIX_LENGTH = 16
const FULL_HASH = /^[a-f0-9]{64}$/
const HASH_PREFIX = /^[a-f0-9]{16}$/

export interface SyncHeadV2 {
  v: typeof SYNC_V2
  accountId: string
  deviceId: string
  rev: number
  savedAt: number
  hash: string
  snapshot: string
}

export interface SyncSnapshotV2 extends SyncState {
  v: typeof SYNC_V2
  accountId: string
  deviceId: string
  rev: number
  savedAt: number
  hash: string
  baseHeads: Record<string, number>
}

export function hashPrefix(hash: string): string {
  return hash.slice(0, HASH_PREFIX_LENGTH).toLowerCase()
}

export function isValidHash(hash: unknown): hash is string {
  return typeof hash === "string" && FULL_HASH.test(hash)
}

export function isValidHashPrefix(hash: unknown): hash is string {
  return typeof hash === "string" && HASH_PREFIX.test(hash)
}

export function headFileName(
  deviceId: string,
  hash: string,
  rev: number
): string {
  return `sync-v2-${deviceId}-head-${rev}-${hashPrefix(hash)}.json`
}

export function snapshotFileName(deviceId: string, hash: string): string {
  return `sync-v2-${deviceId}-snap-${hashPrefix(hash)}.json`
}

// Le hash ne couvre pas le champ `hash` lui-même, sinon il tournerait en rond.
// `canonical` trie les clés : deux appareils calculent donc le même hash pour
// le même état, quel que soit l'ordre d'insertion dans les objets.
export function snapshotHashInput(doc: SyncSnapshotV2): string {
  return canonical({ ...doc, hash: undefined })
}

export async function hashSyncText(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

export async function makeSnapshot(params: {
  accountId: string
  deviceId: string
  rev: number
  state: SyncState
  baseHeads: Record<string, number>
  savedAt?: number
}): Promise<SyncSnapshotV2> {
  const draft: SyncSnapshotV2 = {
    v: SYNC_V2,
    accountId: params.accountId,
    deviceId: params.deviceId,
    rev: params.rev,
    savedAt: params.savedAt ?? Date.now(),
    hash: "",
    baseHeads: params.baseHeads,
    ...params.state,
  }
  const hash = await hashSyncText(snapshotHashInput(draft))
  return { ...draft, hash }
}

export function makeHead(snapshot: SyncSnapshotV2): SyncHeadV2 {
  return {
    v: SYNC_V2,
    accountId: snapshot.accountId,
    deviceId: snapshot.deviceId,
    rev: snapshot.rev,
    savedAt: snapshot.savedAt,
    hash: snapshot.hash,
    snapshot: snapshotFileName(snapshot.deviceId, snapshot.hash),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

function parseBaseHeads(raw: unknown): Record<string, number> {
  const heads: Record<string, number> = {}
  if (!isRecord(raw)) return heads
  for (const [deviceId, rev] of Object.entries(raw)) {
    if (isCount(rev)) heads[deviceId] = rev
  }
  return heads
}

function parseSnapshotRaw(raw: Record<string, unknown>): SyncSnapshotV2 | null {
  if (raw.v !== SYNC_V2) return null
  if (
    typeof raw.accountId !== "string" ||
    typeof raw.deviceId !== "string" ||
    !isCount(raw.rev) ||
    typeof raw.savedAt !== "number" ||
    !isValidHash(raw.hash)
  ) {
    return null
  }
  return {
    v: SYNC_V2,
    accountId: raw.accountId,
    deviceId: raw.deviceId,
    rev: raw.rev,
    savedAt: raw.savedAt,
    hash: raw.hash,
    baseHeads: parseBaseHeads(raw.baseHeads),
    ...parseSyncState(raw),
  }
}

// Le hash couvre le JSON brut, pas l'objet reparsé : un champ ajouté par une
// version plus récente est ignoré par l'ancienne, mais ne fait pas rejeter tout
// l'instantané.
export async function parseVerifiedSnapshot(
  text: string
): Promise<SyncSnapshotV2 | null> {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(raw)) return null
  const doc = parseSnapshotRaw(raw)
  if (!doc) return null
  const hash = await hashSyncText(canonical({ ...raw, hash: undefined }))
  return hash === doc.hash ? doc : null
}

export function parseHead(text: string): SyncHeadV2 | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(raw) || raw.v !== SYNC_V2) return null
  if (
    typeof raw.accountId !== "string" ||
    typeof raw.deviceId !== "string" ||
    !isCount(raw.rev) ||
    typeof raw.savedAt !== "number" ||
    !isValidHash(raw.hash) ||
    typeof raw.snapshot !== "string"
  ) {
    return null
  }
  return {
    v: SYNC_V2,
    accountId: raw.accountId,
    deviceId: raw.deviceId,
    rev: raw.rev,
    savedAt: raw.savedAt,
    hash: raw.hash,
    snapshot: raw.snapshot,
  }
}
