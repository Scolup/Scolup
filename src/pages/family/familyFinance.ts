import type { FinancialAccount } from "litedirecte"

export const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
})
const shortDate = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeZone: "Europe/Paris",
})

export function dateValue(date: string | Date | undefined): number {
  const french =
    typeof date === "string" ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date) : null
  const value =
    date instanceof Date
      ? date.getTime()
      : Date.parse(
          french ? `${french[3]}-${french[2]}-${french[1]}` : (date ?? "")
        )
  return Number.isFinite(value) ? value : 0
}

export function formattedDate(date: string | Date | undefined) {
  const timestamp = dateValue(date)
  return timestamp ? shortDate.format(timestamp) : ""
}

export function financialEntries(accounts: FinancialAccount[]) {
  return accounts
    .flatMap((account, accountIndex) => {
      const source =
        account.libelle || account.libelleCompte || "Compte famille"
      const entries = Array.isArray(account.ecritures) ? account.ecritures : []
      return entries.flatMap((entry, entryIndex) => {
        if (
          typeof entry?.montant !== "number" ||
          !Number.isFinite(entry.montant)
        )
          return []
        return [
          {
            key: `${account.id ?? accountIndex}:${entryIndex}`,
            source,
            name: entry.libelle?.trim() || "Écriture",
            date: entry.date,
            amount: entry.montant,
          },
        ]
      })
    })
    .sort((a, b) => dateValue(b.date) - dateValue(a.date))
}

export type FamilyEntry = ReturnType<typeof financialEntries>[number]

const DAY = 86_400_000

export function expenseTrend(entries: FamilyEntry[]) {
  const debits = new Map<number, number>()
  for (const entry of entries) {
    const date = dateValue(entry.date)
    if (!date || entry.amount >= 0) continue
    const day = Math.floor(date / DAY) * DAY
    debits.set(day, (debits.get(day) ?? 0) - Math.round(entry.amount * 100))
  }
  const points = new Set<number>()
  for (const day of debits.keys()) {
    points.add(day - DAY)
    points.add(day)
    points.add(day + DAY)
  }
  return [...points]
    .sort((a, b) => a - b)
    .map((time) => ({
      time,
      average: (debits.get(time) ?? 0) / 100,
    }))
}
