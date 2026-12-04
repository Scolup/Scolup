import { useState } from "react"
import { Link } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { useAsync } from "@/hooks/useAsync"
import { useLiveRefresh } from "@/hooks/useLiveRefresh"
import { WidgetSkeleton } from "@/pages/home/components/WidgetSkeleton"
import { WidgetError } from "@/pages/home/components/WidgetState"
import {
  fetchFinancialAccounts,
  fetchRecentDocuments,
} from "./fetchFamilyDocuments"
import { ExpensesChart } from "./ExpensesChart"
import { euros, financialEntries, formattedDate } from "./familyFinance"

type PreviewRow = { key: string; label: string; secondary?: string }

function RecentCard({
  title,
  href,
  empty,
  rows,
  chart,
}: {
  title: string
  href: string
  empty: string
  rows: PreviewRow[]
  chart?: React.ReactNode
}) {
  return (
    <section className="flex content-in flex-col gap-1.5 rounded-3xl border border-border/70 bg-card p-4">
      <Link
        to={href}
        className="flex min-h-11 press items-center justify-between gap-2 rounded-2xl px-3 text-sm font-semibold hover:bg-muted/50"
      >
        {title}
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
      </Link>
      {chart}
      {rows.length === 0 && (
        <p className="px-3 pb-2 text-sm text-muted-foreground">{empty}</p>
      )}
      {rows.map(({ key, label, secondary }) => (
        <div
          key={key}
          className="flex items-center justify-between gap-3 rounded-2xl bg-input/50 px-3.5 py-3"
        >
          <span className="min-w-0 truncate text-sm font-medium">{label}</span>
          {secondary && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {secondary}
            </span>
          )}
        </div>
      ))}
    </section>
  )
}

export function RecentDocuments() {
  const [revision, retry] = useState(0)
  const live = useLiveRefresh("documents")
  const { data, error, loading } = useAsync(fetchRecentDocuments, [
    live,
    revision,
  ])
  if (loading) return <WidgetSkeleton />
  if (error)
    return (
      <WidgetError
        label="Derniers documents"
        onRetry={() => retry(revision + 1)}
      />
    )
  const rows = (data ?? []).map((doc) => ({
    key: `${doc.type}:${doc.id}:${doc.name}`,
    label: doc.name,
    secondary: formattedDate(doc.date),
  }))
  return (
    <RecentCard
      title="Documents"
      href="/documents"
      empty="Aucun document disponible."
      rows={rows}
    />
  )
}

export function RecentExpenses() {
  const [revision, retry] = useState(0)
  const { data, error, loading } = useAsync(fetchFinancialAccounts, [revision])
  if (loading) return <WidgetSkeleton />
  if (error)
    return (
      <WidgetError
        label="Dernières dépenses"
        onRetry={() => retry(revision + 1)}
      />
    )
  const entries = financialEntries(data ?? [])
  const rows = entries
    .filter((entry) => entry.amount < 0)
    .slice(0, 3)
    .map((entry) => ({
      key: entry.key,
      label: entry.name,
      secondary: euros.format(-entry.amount),
    }))
  return (
    <RecentCard
      title="Finances"
      chart={<ExpensesChart entries={entries} compact />}
      href="/finances"
      empty="Aucune dépense enregistrée."
      rows={rows}
    />
  )
}
