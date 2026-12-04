import type { FamilyDocuments, SchoolDocument } from "litedirecte"
import type { DownloadableFile } from "@/lib/attachments"
import { dateValue } from "./familyFinance"
import { ld } from "@/services/litedirecte"

const categories = [
  { key: "factures", label: "Factures", type: "Facture" },
  { key: "notes", label: "Bulletins", type: "Note" },
  { key: "viescolaire", label: "Vie scolaire", type: "VS" },
  { key: "administratifs", label: "Administratifs", type: "" },
  { key: "adultes", label: "Responsables", type: "" },
  { key: "inscriptions", label: "Inscriptions", type: "INSCR" },
  { key: "entreprises", label: "Entreprises", type: "" },
] as const

function files(
  documents: SchoolDocument[] | undefined,
  type: string
): (DownloadableFile & { date?: string | Date })[] {
  return (Array.isArray(documents) ? documents : []).flatMap((doc) => {
    const id = doc?.id
    if (!id) return []
    const name = doc.libelle?.trim() || "Document"
    const pdf = type === "Note" || type === "Facture"
    return [
      {
        id,
        date: doc.date,
        name: pdf && !/\.[a-z0-9]{2,5}$/i.test(name) ? `${name}.pdf` : name,
        type: type === "Facture" ? type : doc.type || type,
      },
    ]
  })
}

export async function fetchFamilyDocuments(force: boolean) {
  const data: FamilyDocuments = await ld.documents.getDocuments({ force })
  return categories
    .map(({ key, label, type }) => ({ label, files: files(data?.[key], type) }))
    .filter((group) => group.files.length > 0)
}

export async function fetchInvoices() {
  return files(await ld.finances.getInvoices(), "Facture")
}

export async function fetchRecentDocuments() {
  const groups = await fetchFamilyDocuments(false)
  return groups
    .flatMap(({ files }) => files)
    .sort((a, b) => dateValue(b.date) - dateValue(a.date))
    .slice(0, 3)
}

export const fetchFinancialAccounts = () => ld.finances.getAccounts()
