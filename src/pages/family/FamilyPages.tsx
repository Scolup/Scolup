import { useEffect, useState, type ReactNode } from "react"

export function ChildProgressPage() {
  const snapshot = useChildSnapshot()
  return (
    <FamilyPage
      title={
        snapshot.name ? `Rubis et quêtes · ${snapshot.name}` : "Rubis et quêtes"
      }
      overlay
    >
      {snapshot.loading && <Skeleton className="h-20 rounded-3xl" />}
      {!snapshot.loading && !snapshot.data && (
        <p className="text-sm text-muted-foreground">
          La progression de cet enfant n’est pas disponible.
        </p>
      )}
      {snapshot.data && (
        <>
          <p className="text-2xl font-bold">{snapshot.data.rubies} rubis</p>
          <ul className="divide-y divide-border/60 rounded-3xl border border-border/70 bg-card">
            {snapshot.data.quests.map((quest) => (
              <li
                key={quest.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium">{quest.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {quest.description}
                  </p>
                </div>
                <span className="shrink-0 text-sm tabular-nums">
                  {quest.count}/{quest.goal}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </FamilyPage>
  )
}

import { useNavigate } from "react-router"
import { ArrowLeftIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { track } from "@/features/quests/service"
import { useChildSnapshot } from "@/features/family/childSnapshot"
import { ProfileAvatar } from "@/components/ProfileAvatar"
import { AnimatedNumber } from "@/components/AnimatedNumber"
import { Documents } from "@/components/Documents"
import { LoadError } from "@/components/LoadError"
import { Skeleton } from "@/components/ui/skeleton"
import { useAsync } from "@/hooks/useAsync"
import { errorMessage } from "@/services/errors"
import {
  fetchFamilyDocuments,
  fetchFinancialAccounts,
  fetchInvoices,
} from "./fetchFamilyDocuments"

import { fetchFamilyInfo } from "./fetchFamilyInfo"
import { euros, financialEntries, formattedDate } from "./familyFinance"

import { ExpensesChart } from "./ExpensesChart"

function FamilyPage({
  title,
  children,
  overlay = false,
}: {
  title: string
  children: ReactNode
  overlay?: boolean
}) {
  const navigate = useNavigate()
  if (!overlay) {
    return (
      <main aria-label={title} className="flex w-full flex-col gap-5 p-4">
        {children}
      </main>
    )
  }
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-background">
      <header className="flex shrink-0 items-center gap-2 border-b border-border p-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Retour"
          className="size-11 shrink-0"
          onClick={() => navigate("/")}
        >
          <HugeiconsIcon icon={ArrowLeftIcon} className="size-5" />
        </Button>
        <h1 className="text-base font-semibold">{title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex w-full flex-col gap-6 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  )
}

function SectionStatus({
  status,
  empty,
  retry,
}: {
  status: {
    loading: boolean
    data: readonly unknown[] | undefined
    error: unknown
  }
  empty: string
  retry: () => void
}) {
  if (status.loading)
    return (
      <Skeleton
        role="status"
        aria-label="Chargement"
        className="h-14 rounded-2xl"
      />
    )
  if (status.error)
    return (
      <LoadError
        message={errorMessage(status.error, "Chargement impossible.")}
        onRetry={retry}
      />
    )
  if (status.data?.length === 0)
    return <p className="text-sm text-muted-foreground">{empty}</p>
  return null
}

export function FamilyDocumentsPage() {
  const [revision, retry] = useState(0)
  const docs = useAsync(() => fetchFamilyDocuments(revision > 0), [revision])
  const documentsLoaded = docs.data !== undefined
  useEffect(() => {
    if (documentsLoaded) void track("family-document")
  }, [documentsLoaded])

  return (
    <FamilyPage title="Documents">
      <SectionStatus
        status={docs}
        empty="Aucun document disponible."
        retry={() => retry(revision + 1)}
      />
      {docs.data?.map((group) => (
        <section key={group.label} className="grid gap-2">
          <h2 className="text-sm font-semibold">{group.label}</h2>
          <Documents documents={group.files} fileType="" bare />
        </section>
      ))}
    </FamilyPage>
  )
}

export function FinancesPage() {
  const [revision, retry] = useState(0)
  const accounts = useAsync(fetchFinancialAccounts, [revision])
  const invoices = useAsync(fetchInvoices, [revision])
  const reload = () => retry(revision + 1)
  const entries = financialEntries(accounts.data ?? []).filter(
    (entry) => entry.amount < 0
  )
  const accountsLoaded = accounts.data !== undefined
  useEffect(() => {
    if (accountsLoaded) void track("family-finance")
  }, [accountsLoaded])
  const balances = (accounts.data ?? []).flatMap(({ solde }) =>
    typeof solde === "number" && Number.isFinite(solde)
      ? [Math.round(solde * 100)]
      : []
  )
  const balance = balances.length
    ? balances.reduce((sum, value) => sum + value, 0) / 100
    : null

  return (
    <FamilyPage title="Finances">
      <section className="grid gap-2">
        <h2 className="text-sm font-semibold">Situation financière</h2>
        <SectionStatus
          status={accounts}
          empty="Aucun compte financier disponible."
          retry={reload}
        />
        {!!accounts.data?.length && (
          <section
            aria-label="Évolution des dépenses"
            className="flex flex-col gap-2 rounded-3xl border border-border/70 bg-card px-4 pt-3.5 pb-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">Dépenses</h3>
              </div>
              {balance !== null && (
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Solde</p>
                  <AnimatedNumber
                    value={euros.format(balance)}
                    className="text-2xl font-bold tabular-nums"
                  />
                </div>
              )}
            </div>
            <ExpensesChart entries={entries} />
          </section>
        )}
      </section>
      {!!entries.length && (
        <section>
          <h2 className="px-1 pb-2 text-sm font-semibold">
            Dernières dépenses
          </h2>
          <ul className="divide-y divide-border/60 overflow-hidden rounded-3xl border border-border/70 bg-card">
            {entries.map((entry) => (
              <li
                key={entry.key}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{entry.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[entry.source, formattedDate(entry.date)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span
                  className={
                    entry.amount < 0
                      ? "shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-primary-text tabular-nums"
                      : "shrink-0 rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums"
                  }
                >
                  {euros.format(entry.amount)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="grid gap-2">
        <h2 className="text-sm font-semibold">Factures</h2>
        <SectionStatus
          status={invoices}
          empty="Aucune facture disponible."
          retry={reload}
        />
        {!!invoices.data?.length && (
          <Documents
            documents={invoices.data}
            fileType="Facture"
            onDownload={(file) => void track("family-invoice", String(file.id))}
            bare
          />
        )}
      </section>
    </FamilyPage>
  )
}

export function FamilyInfoPage() {
  const [revision, retry] = useState(0)
  const info = useAsync(() => fetchFamilyInfo(revision > 0), [revision])

  return (
    <FamilyPage title="Vos informations" overlay>
      <SectionStatus
        status={{ ...info, data: info.data?.fields }}
        empty="Aucune information disponible."
        retry={() => retry(revision + 1)}
      />
      {info.data && (
        <div>
          <div className="flex items-center gap-4 border-b border-border/70 px-4 pb-5">
            <ProfileAvatar
              name={info.data.name}
              photo={info.data.photo}
              className="size-20"
            />
            <p className="min-w-0 text-2xl font-bold break-words">
              {info.data.name}
            </p>
          </div>
          <dl className="divide-y divide-border/60">
            {info.data.fields.map(({ label, value }) => (
              <div
                key={label}
                className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr]"
              >
                <dt className="text-sm font-medium">{label}</dt>
                <dd className="text-sm break-words text-muted-foreground">
                  {value || "Non renseigné"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </FamilyPage>
  )
}
