// Noms des fichiers de synchronisation dans le cloud. Chaque appareil n'écrit
// QUE les siens, donc deux appareils ne s'écrasent jamais :
//   sync-<appareil>.json                          ancien format (miroir)
//   sync-v2-<appareil>-snap-<hash>.json           instantané immuable
//   sync-v2-<appareil>-head-<rev>-<hash>.json     pointeur vers l'instantané
// Pur : pas de réseau, pas de stockage.

export const SYNC_FOLDER = ".scolup"

export function syncFileName(deviceId: string): string {
  return `sync-${deviceId}.json`
}

export function isCanonicalLegacyName(
  libelle: string,
  deviceId: string
): boolean {
  return libelle === syncFileName(deviceId)
}

// Le cloud peut empiler plusieurs suffixes " (1) (2)" sur un même nom.
const DUPLICATE_SUFFIX = String.raw`(?: \(\d+\))*`
const LEGACY_NAME = new RegExp(
  String.raw`^sync-([a-z0-9]{8,32})${DUPLICATE_SUFFIX}\.json$`
)
const HEAD_NAME = new RegExp(
  String.raw`^sync-v2-([a-z0-9]{8,32})-head-(\d+)-([a-f0-9]{16})${DUPLICATE_SUFFIX}\.json$`
)
const SNAPSHOT_NAME = new RegExp(
  String.raw`^sync-v2-([a-z0-9]{8,32})-snap-([a-f0-9]{16})${DUPLICATE_SUFFIX}\.json$`
)

// Tolère le suffixe " (1)" que le cloud pourrait ajouter si un envoi sous un
// nom existant créait un doublon au lieu d'écraser.
function deviceIdOf(libelle: string): string | null {
  const match = LEGACY_NAME.exec(libelle)
  return match ? match[1] : null
}

function newestFirst<T extends { libelle: string; date: string }>(
  a: T,
  b: T
): number {
  return a.date !== b.date
    ? a.date < b.date
      ? 1
      : -1
    : a.libelle < b.libelle
      ? -1
      : 1
}

export interface SyncFileGroup<T extends { libelle: string; date: string }> {
  legacy: T[]
  heads: T[]
  snapshots: T[]
}

type SyncFile = { libelle: string; date: string }

// Sépare, pour chaque appareil, l'ancien fichier unique et les fichiers v2.
// Les trois listes sont triées du plus récent au plus ancien. Un fichier qui
// n'est pas reconnu est ignoré : la synchronisation ne doit jamais échouer sur
// un nom inattendu.
export function groupSyncFiles<T extends SyncFile>(
  files: T[]
): Map<string, SyncFileGroup<T>> {
  const groups = new Map<string, SyncFileGroup<T>>()
  const get = (id: string) => {
    const group = groups.get(id) ?? { legacy: [], heads: [], snapshots: [] }
    groups.set(id, group)
    return group
  }
  for (const file of files) {
    const head = HEAD_NAME.exec(file.libelle)
    if (head) {
      get(head[1]).heads.push(file)
      continue
    }
    const snapshot = SNAPSHOT_NAME.exec(file.libelle)
    if (snapshot) {
      get(snapshot[1]).snapshots.push(file)
      continue
    }
    const legacy = deviceIdOf(file.libelle)
    if (legacy) get(legacy).legacy.push(file)
  }
  for (const group of groups.values()) {
    group.legacy.sort(newestFirst)
    // Une tête plus récente est celle qui porte la plus grande révision, même
    // si le cloud donne la même date à deux écritures rapprochées.
    group.heads.sort(
      (a, b) =>
        (headRevOfName(b.libelle) ?? -1) - (headRevOfName(a.libelle) ?? -1) ||
        newestFirst(a, b)
    )
    group.snapshots.sort(newestFirst)
  }
  return groups
}

export function headHashOfName(libelle: string): string | null {
  return HEAD_NAME.exec(libelle)?.[3] ?? null
}

export function headRevOfName(libelle: string): number | null {
  const raw = HEAD_NAME.exec(libelle)?.[2]
  if (raw === undefined) return null
  const rev = Number(raw)
  return Number.isSafeInteger(rev) && rev >= 0 ? rev : null
}

export function snapshotHashOfName(libelle: string): string | null {
  return SNAPSHOT_NAME.exec(libelle)?.[2] ?? null
}
