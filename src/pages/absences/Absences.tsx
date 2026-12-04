import { useCallback } from "react"
import { m } from "motion/react"
import { useNavigate } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeftIcon, Chair02Icon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import { InlineError } from "@/components/InlineError"
import { useDelayedLoading } from "@/hooks/useDelayedLoading"
import { useAttendance } from "./hooks/useAttendance"
import { AbsencesContent } from "./components/AbsencesContent"
import { AbsencesSkeleton } from "./components/AbsencesSkeleton"

export function Absences({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate()
  const {
    events,
    observations,
    sanctions,
    dispenses,
    isEmpty,
    stats,
    loading,
    error,
    retry,
  } = useAttendance()

  const goBack = useCallback(() => {
    navigate("/")
  }, [navigate])
  const showSkeleton = useDelayedLoading(loading)

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18, ease: [0.25, 0.1, 0.15, 1] }}
      className={
        embedded
          ? "flex flex-col"
          : "fixed inset-0 z-30 flex flex-col bg-background"
      }
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border p-4">
        {!embedded && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Retour"
            className="size-11 shrink-0"
            onClick={goBack}
          >
            <HugeiconsIcon icon={ArrowLeftIcon} className="size-5" />
          </Button>
        )}
        <h1 className="truncate text-base font-semibold text-foreground">
          Assiduité
        </h1>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          showSkeleton ? (
            <AbsencesSkeleton />
          ) : null
        ) : error ? (
          <InlineError message={error} onRetry={retry} />
        ) : isEmpty ? (
          <EmptyState
            icon={Chair02Icon}
            title="Rien à signaler"
            description="Aucune absence, aucun retard et aucune observation enregistrés."
          />
        ) : (
          <AbsencesContent
            eventCount={events.length}
            observations={observations}
            sanctions={sanctions}
            dispenses={dispenses}
            stats={stats}
          />
        )}
      </div>
    </m.div>
  )
}
