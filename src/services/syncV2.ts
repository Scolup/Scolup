// Lecture et publication des instantanés v2. Un appareil ne lit qu'UNE source
// par autre appareil : son instantané v2 s'il existe, sinon son ancien fichier
// v1. Un instantané est créé puis relu et vérifié avant que la tête ne soit
// publiée ; une panne au mauvais moment laisse donc toujours l'ancienne tête
// valide en place.

import type { CloudFileNode, CloudNode } from "litedirecte"
import type { SyncState } from "@/features/sync/document"
import { decodeSyncText, encodeSyncText } from "@/features/sync/encoding"
import {
  groupSyncFiles,
  headHashOfName,
  headRevOfName,
  snapshotHashOfName,
  type SyncFileGroup,
} from "@/features/sync/files"
import {
  hashPrefix,
  headFileName,
  makeHead,
  makeSnapshot,
  parseHead,
  parseVerifiedSnapshot,
  snapshotFileName,
  type SyncSnapshotV2,
} from "@/features/sync/v2"
import {
  createText,
  ensureSyncFolder,
  listSyncFolder,
  readText,
  removeNodes,
} from "./cloudTransport"
import type { SyncListing } from "./cloudTransport"
import { cleanupLegacyMirrors, readLegacyState } from "./syncMigration"
import type { SeenSyncSource } from "./syncMeta"

export interface RemoteSync {
  // États lus pendant ce passage. Les appareils dont les fichiers n'ont pas
  // changé depuis le dernier passage n'y figurent pas : leur état est déjà en
  // base.
  states: SyncState[]
  baseHeads: Record<string, number>
  // Plus haute révision visible dans les noms de têtes, même si l'instantané
  // correspondant est illisible : empêche notre nouvelle tête de régresser.
  maxHeadRevs: Record<string, number>
  // Sources déjà fusionnées, par appareil : évite de retélécharger un fichier
  // identique à chaque passage.
  seen: Record<string, SeenSyncSource>
  ownHeadReadable: boolean
}

interface PublishResult {
  hash: string
  rev: number
  headName: string
  snapshotName: string
}

async function readSnapshotFile(
  node: CloudFileNode,
  deviceId: string,
  accountId: string,
  expectedPrefix: string | null
): Promise<SyncSnapshotV2 | null> {
  try {
    const text = decodeSyncText(await readText(node))
    const doc = await parseVerifiedSnapshot(text)
    if (!doc || doc.deviceId !== deviceId || doc.accountId !== accountId) {
      return null
    }
    if (expectedPrefix !== null && hashPrefix(doc.hash) !== expectedPrefix) {
      return null
    }
    const fromName = snapshotHashOfName(node.libelle)
    if (fromName !== null && hashPrefix(doc.hash) !== fromName) return null
    return doc
  } catch {
    return null
  }
}

interface ReadV2Result {
  snapshot: SyncSnapshotV2
  headName: string | null
}

async function readV2Group(
  group: SyncFileGroup<CloudFileNode>,
  deviceId: string,
  accountId: string
): Promise<ReadV2Result | null> {
  for (const head of group.heads) {
    const headHash = headHashOfName(head.libelle)
    const headRev = headRevOfName(head.libelle)
    if (headHash === null || headRev === null) continue
    const candidates = group.snapshots.filter(
      (node) => snapshotHashOfName(node.libelle) === headHash
    )
    for (const node of candidates) {
      const doc = await readSnapshotFile(node, deviceId, accountId, headHash)
      if (doc && doc.rev === headRev) {
        return { snapshot: doc, headName: head.libelle }
      }
    }
  }
  // Une tête illisible ne doit pas empêcher de récupérer un instantané orphelin
  // (publication interrompue juste avant la tête, ou tête abîmée).
  for (const node of group.snapshots) {
    const doc = await readSnapshotFile(
      node,
      deviceId,
      accountId,
      snapshotHashOfName(node.libelle)
    )
    if (doc) return { snapshot: doc, headName: null }
  }
  return null
}

export async function readRemoteSync(
  listing: SyncListing,
  deviceId: string,
  accountId: string,
  known: Record<string, SeenSyncSource>
): Promise<RemoteSync> {
  const states: SyncState[] = []
  const baseHeads: Record<string, number> = {}
  const maxHeadRevs: Record<string, number> = {}
  const seen: Record<string, SeenSyncSource> = {}
  let ownHeadReadable = false

  await Promise.all(
    [...groupSyncFiles(listing.files)].map(async ([id, group]) => {
      const source: SeenSyncSource = { ...known[id] }
      const head = group.heads[0]
      const headName = head?.libelle ?? null
      const headRev = head ? headRevOfName(head.libelle) : null
      let currentHeadRead = false

      maxHeadRevs[id] = group.heads.reduce(
        (max, node) => Math.max(max, headRevOfName(node.libelle) ?? 0),
        0
      )

      if (headName && headRev !== null) {
        const headHash = headHashOfName(headName)
        const snapshotPresent =
          headHash !== null &&
          group.snapshots.some(
            (node) => snapshotHashOfName(node.libelle) === headHash
          )

        // Tête inchangée et instantané toujours présent : inutile de
        // retélécharger. Vérifier la présence évite de garder éternellement une
        // tête dont l'instantané a été supprimé.
        if (source.head === headName && snapshotPresent) {
          baseHeads[id] = headRev
          currentHeadRead = true
        } else {
          // Si la tête la plus récente est corrompue, on essaie les précédentes
          // avant de se rabattre sur l'ancien fichier v1.
          const read = await readV2Group(group, id, accountId)
          if (read) {
            states.push(read.snapshot)
            baseHeads[id] = Math.max(baseHeads[id] ?? 0, read.snapshot.rev)
            // On ne mémorise que la tête effectivement lue : une tête plus
            // récente illisible sera retentée au prochain passage.
            if (read.headName === headName) {
              source.head = headName
              currentHeadRead = true
            }
          }
        }
        if (id === deviceId) ownHeadReadable = currentHeadRead
      } else {
        // Aucune tête exploitable : instantané orphelin d'une publication
        // interrompue, ou nom de tête illisible.
        const read = await readV2Group(group, id, accountId)
        if (read) {
          states.push(read.snapshot)
          baseHeads[id] = Math.max(baseHeads[id] ?? 0, read.snapshot.rev)
        }
        if (id === deviceId) ownHeadReadable = false
      }

      // L'ancien fichier est mutable. Tant qu'aucune source v2 n'a été lue, on
      // le relit à chaque passage : son nom, sa date et sa taille peuvent ne pas
      // changer alors que son contenu a changé. Une fois la v2 lue, le jeton
      // suffit et évite un téléchargement inutile.
      const legacy = group.legacy[0]
      if (legacy) {
        const token = `${legacy.libelle}|${legacy.date}|${legacy.taille}`
        if (!currentHeadRead || source.legacy !== token) {
          const doc = await readLegacyState(legacy, accountId, id)
          if (doc) {
            states.push(doc)
            baseHeads[id] = Math.max(baseHeads[id] ?? 0, doc.rev)
            source.legacy = token
            source.rev = doc.rev
          }
        } else if (source.rev !== undefined) {
          baseHeads[id] = Math.max(baseHeads[id] ?? 0, source.rev)
        }
      }

      if (source.head || source.legacy) seen[id] = source
    })
  )

  return { states, baseHeads, maxHeadRevs, seen, ownHeadReadable }
}

function matchesHead(head: ReturnType<typeof makeHead>, text: string): boolean {
  const parsed = parseHead(decodeSyncText(text))
  return (
    parsed?.hash === head.hash &&
    parsed.accountId === head.accountId &&
    parsed.deviceId === head.deviceId &&
    parsed.rev === head.rev &&
    parsed.snapshot === head.snapshot
  )
}

async function writeHead(
  head: ReturnType<typeof makeHead>,
  listing: SyncListing,
  folder: CloudNode
): Promise<CloudFileNode> {
  const name = headFileName(head.deviceId, head.hash, head.rev)
  const existing = listing.files.find(
    (node) => node.libelle === name && !node.isTrash
  )
  const text = encodeSyncText(JSON.stringify(head))

  // Le nom contient déjà la révision et le hash : une tête existante au bon
  // nom est donc déjà la bonne. On ne la réécrit jamais (le cloud peut créer
  // un doublon plutôt que d'écraser un fichier existant).
  if (existing) {
    try {
      if (matchesHead(head, await readText(existing))) {
        return existing
      }
    } catch {
      // Tête illisible : on la remplace, l'instantané reste intact.
    }
    await removeNodes([existing]).catch(() => {})
  }

  const node = await createText(text, name, folder)
  if (!matchesHead(head, await readText(node))) {
    throw new Error("sync: tête v2 invalide après écriture")
  }
  return node
}

// Crée l'instantané (immuable), le relit pour vérifier son hash, puis publie
// la tête. Aucune suppression n'a lieu ici : le nettoyage vient après.
export async function publishV2Snapshot(
  listing: SyncListing,
  deviceId: string,
  accountId: string,
  state: SyncState,
  baseHeads: Record<string, number>,
  rev: number
): Promise<PublishResult> {
  const snapshot = await makeSnapshot({
    accountId,
    deviceId,
    rev,
    state,
    baseHeads,
  })
  const name = snapshotFileName(deviceId, snapshot.hash)
  const folder = await ensureSyncFolder(listing)
  const existing = listing.files.find(
    (node) => node.libelle === name && !node.isTrash
  )

  let snapshotNode: CloudFileNode | null = null
  if (existing) {
    const same =
      (
        await readSnapshotFile(
          existing,
          deviceId,
          accountId,
          hashPrefix(snapshot.hash)
        )
      )?.hash === snapshot.hash
    snapshotNode = same ? existing : null
  }
  if (!snapshotNode) {
    snapshotNode = await createText(
      encodeSyncText(JSON.stringify(snapshot)),
      name,
      folder
    )
  }

  const verified = await readSnapshotFile(
    snapshotNode,
    deviceId,
    accountId,
    hashPrefix(snapshot.hash)
  )
  if (!verified || verified.hash !== snapshot.hash) {
    throw new Error("sync: instantané v2 invalide après écriture")
  }

  const head = makeHead(snapshot)
  const headNode = await writeHead(head, listing, folder)
  return {
    hash: snapshot.hash,
    rev: snapshot.rev,
    headName: headNode.libelle,
    snapshotName: snapshotNode.libelle,
  }
}

// Supprime les anciennes têtes de CET appareil et ne garde que l'instantané
// courant plus deux précédents (au cas où un autre appareil serait en train de
// lire). Les fichiers des autres appareils ne sont jamais touchés.
export async function cleanupV2Files(
  deviceId: string,
  keepHeadName: string,
  keepSnapshotName: string
): Promise<void> {
  const fresh = await listSyncFolder()
  if (!fresh) return
  const group = groupSyncFiles(fresh.files).get(deviceId)
  if (!group) return

  const oldHeads = group.heads.filter((node) => node.libelle !== keepHeadName)
  const oldSnapshots = group.snapshots
    .filter((node) => node.libelle !== keepSnapshotName)
    .slice(2)
  await removeNodes([...oldHeads, ...oldSnapshots]).catch(() => {})
  await cleanupLegacyMirrors(fresh, deviceId)
}
