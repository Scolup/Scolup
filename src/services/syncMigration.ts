// Migration douce depuis l'ancien format `sync-<deviceId>.json`.
//
// Le nouveau moteur n'a besoin que d'une source par appareil. Tant qu'un
// appareil n'a pas publié de tête v2, on lit son ancien fichier ; une fois la
// tête v2 vérifiée, l'ancien fichier est ignoré. On continue à l'écrire en
// miroir pour que les anciennes versions de l'app ne cassent pas, sans jamais
// faire dépendre les nouvelles de sa lecture.
//
// Ce fichier est le seul endroit qui connaît l'ancien format.

import {
  decodeLegacySyncText,
  encodeLegacySyncText,
} from "@/features/sync/encoding"
import {
  DOC_VERSION,
  parseDoc,
  type SyncDoc,
  type SyncState,
} from "@/features/sync/document"
import {
  groupSyncFiles,
  isCanonicalLegacyName,
  syncFileName,
} from "@/features/sync/files"
import {
  createText,
  ensureSyncFolder,
  readText,
  removeNodes,
  writeText,
} from "./cloudTransport"
import type { SyncListing } from "./cloudTransport"
import type { CloudFileNode } from "litedirecte"

export async function readLegacyState(
  node: CloudFileNode,
  accountId: string,
  deviceId: string
): Promise<SyncDoc | null> {
  try {
    const doc = parseDoc(decodeLegacySyncText(await readText(node)))
    if (!doc || doc.accountId !== accountId || doc.deviceId !== deviceId) {
      return null
    }
    return doc
  } catch {
    return null
  }
}

// Renvoie le jeton de la source écrite ("nom|date|taille"), pour que le passage
// suivant sache qu'il n'a pas besoin de la relire.
export async function mirrorLegacyState(
  listing: SyncListing,
  deviceId: string,
  accountId: string,
  state: SyncState,
  rev: number
): Promise<string> {
  const folder = await ensureSyncFolder(listing)
  const legacy = groupSyncFiles(listing.files).get(deviceId)?.legacy ?? []
  // Écrire sous le nom canonique garde les anciennes versions capables de
  // retrouver l'appareil, même si le cloud a laissé des doublons suffixés.
  const canonical =
    legacy.find((node) => isCanonicalLegacyName(node.libelle, deviceId)) ?? null
  const doc: SyncDoc = {
    v: DOC_VERSION,
    accountId,
    deviceId,
    rev,
    savedAt: Date.now(),
    ...state,
  }
  const text = encodeLegacySyncText(JSON.stringify(doc))
  let node: CloudFileNode
  if (canonical) {
    try {
      node = await writeText(text, syncFileName(deviceId), folder, canonical)
    } catch {
      // Le cloud refuse parfois d'écraser un fichier existant : on recrée
      // l'ancien miroir. L'autorité reste l'instantané v2, déjà publié.
      await removeNodes([canonical])
      node = await createText(text, syncFileName(deviceId), folder)
    }
  } else {
    node = await createText(text, syncFileName(deviceId), folder)
  }
  return `${node.libelle}|${node.date}|${node.taille}`
}

// Ne garde qu'un miroir legacy par appareil. Appelé seulement après une
// écriture réussie : tant que le nouveau fichier n'est pas là, l'ancien reste.
export async function cleanupLegacyMirrors(
  listing: SyncListing,
  deviceId: string
): Promise<void> {
  const group = groupSyncFiles(listing.files).get(deviceId)
  if (
    !group?.legacy.some((node) => isCanonicalLegacyName(node.libelle, deviceId))
  ) {
    return
  }
  const duplicates = group.legacy.filter(
    (node) => !isCanonicalLegacyName(node.libelle, deviceId)
  )
  if (duplicates.length > 0) await removeNodes(duplicates).catch(() => {})
}
