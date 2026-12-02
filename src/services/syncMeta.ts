// État durable de la synchronisation, conservé en IndexedDB plutôt qu'en
// localStorage : il survit mieux aux nettoyages partiels et décrit exactement
// ce qui a déjà été envoyé au cloud.

import { getDB } from "./storage"

// Dernières sources de chaque appareil déjà fusionnées localement. Comparer ces
// jetons avec la liste du cloud évite de retélécharger un fichier inchangé.
export interface SeenSyncSource {
  head?: string // nom du fichier de tête v2
  legacy?: string // "nom|date|taille" de l'ancien fichier, réécrit sur place
  rev?: number // dernière révision lue dans l'ancien fichier
}

export interface SyncMeta {
  accountId: string
  deviceId: string
  rev: number
  fingerprint: string | null
  hash: string | null
  headName: string | null
  legacyFingerprint: string | null
  lastSyncAt: number | null
  migratedAt: number | null
  seen: Record<string, SeenSyncSource>
}

export function emptySyncMeta(accountId: string, deviceId: string): SyncMeta {
  return {
    accountId,
    deviceId,
    rev: 0,
    fingerprint: null,
    hash: null,
    headName: null,
    legacyFingerprint: null,
    lastSyncAt: null,
    migratedAt: null,
    seen: {},
  }
}

export async function readSyncMeta(
  accountId: string
): Promise<SyncMeta | null> {
  try {
    const db = await getDB()
    return (await db.get("syncMeta", accountId)) ?? null
  } catch {
    return null
  }
}

export async function writeSyncMeta(meta: SyncMeta): Promise<void> {
  try {
    const db = await getDB()
    await db.put("syncMeta", meta, meta.accountId)
  } catch {
    // Sans métadonnées, le prochain passage relira la tête du cloud et
    // réécrira au pire un instantané identique : jamais de perte.
  }
}
