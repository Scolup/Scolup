// Tout ce que la synchronisation demande au cloud EcoleDirecte, via Litedirecte.
// Ce fichier isole les deux comportements du cloud qui n'ont pas pu être
// vérifiés ici (voir les mentions À VÉRIFIER) : si l'un d'eux est faux, c'est
// le seul endroit à corriger.

import type { CloudFileNode, CloudNode } from "litedirecte"
import { SYNC_FOLDER } from "@/features/sync/files"
import { ld } from "./litedirecte"

export interface SyncListing {
  root: CloudNode
  folder: CloudNode | null
  files: CloudFileNode[]
}

// `force` est indispensable : getCloud est mis en cache 60 s par le SDK et les
// envois ne l'invalident pas, on lirait sinon l'état d'avant notre propre écriture.
export async function listSyncFolder(): Promise<SyncListing | null> {
  const tree = await ld.cloud.getCloud({ force: true })
  const root = tree[0]
  if (!root || root.type !== "folder") {
    console.warn("[sync] no root folder")
    return null
  }
  const folder =
    root.children?.find(
      (node) =>
        node.type === "folder" && node.libelle === SYNC_FOLDER && !node.isTrash
    ) ?? null
  if (!folder) {
    return { root, folder: null, files: [] }
  }
  const files = (folder.children ?? []).filter(
    (node): node is CloudFileNode => node.type === "file" && !node.isTrash
  )
  return { root, folder, files }
}

export async function ensureSyncFolder(
  listing: SyncListing
): Promise<CloudNode> {
  if (listing.folder) return listing.folder
  const created = await ld.cloud.createFolder(SYNC_FOLDER, listing.root)
  // Deux appareils peuvent créer le dossier au même moment. On relit pour
  // adopter le dossier canonique. Le dossier en trop n'est pas supprimé : un
  // autre onglet a pu y écrire entre-temps, et un dossier vide ne gêne rien.
  const fresh = await listSyncFolder().catch(() => null)
  const canonical = fresh?.folder
  if (canonical && canonical.id !== created.id) {
    listing.folder = canonical
    if (fresh) listing.files = fresh.files
    return canonical
  }
  listing.folder = created
  if (fresh) listing.files = fresh.files
  return created
}

async function tryDownload(
  node: CloudFileNode,
  leTypeDeFichier: string
): Promise<string> {
  const blob = (await ld.downloads.download({
    as: "blob",
    params: {
      fichierId: node.id,
      leTypeDeFichier,
      forceDownload: 0,
    },
  } as never)) as Blob
  return blob.text()
}

export async function readText(node: CloudFileNode): Promise<string> {
  // Le type de fichier pour les fichiers cloud n'est pas documenté.
  // On essaie plusieurs valeurs connues.
  const types = ["CLOUD", "FICHIER_CLOUD", "TEXT", "FICHIER_CDT", ""]
  let lastError: Error | null = null
  for (const type of types) {
    try {
      return await tryDownload(node, type)
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e))
    }
  }
  throw lastError ?? new Error("All download attempts failed")
}

// Crée un fichier qui n'existe pas encore. Les instantanés v2 sont immuables
// et portent leur hash dans leur nom : on n'écrase jamais un bon fichier.
export async function createText(
  text: string,
  name: string,
  folder: CloudNode
): Promise<CloudFileNode> {
  const node = await ld.cloud.createTextFile(text, name, folder)
  return node as CloudFileNode
}

// Réécrit un fichier existant. Sert uniquement au miroir legacy, jamais aux
// instantanés v2 : si cette écriture échoue, le fichier v2 reste intact.
export async function updateText(
  text: string,
  node: CloudFileNode
): Promise<CloudFileNode> {
  return (await ld.cloud.updateTextFile(text, node)) as CloudFileNode
}

export async function writeText(
  text: string,
  name: string,
  folder: CloudNode,
  existing: CloudFileNode | undefined
): Promise<CloudFileNode> {
  if (existing) return updateText(text, existing)
  return createText(text, name, folder)
}

export async function removeNodes(nodes: CloudNode[]): Promise<void> {
  if (nodes.length > 0) {
    await ld.cloud.deleteNodes(nodes)
  }
}
