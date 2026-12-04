import { lazy, Suspense, useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import {
  euros,
  expenseTrend,
  formattedDate,
  type FamilyEntry,
} from "./familyFinance"

const Chart = lazy(() =>
  import("@/pages/grades/components/GradesTrendChart").then((module) => ({
    default: module.GradesTrendChart,
  }))
)

export function ExpensesChart({
  entries,
  compact = false,
}: {
  entries: FamilyEntry[]
  compact?: boolean
}) {
  const [focused, setFocused] = useState<{
    time: number
    average: number
  } | null>(null)
  const trend = expenseTrend(entries)
  if (!trend.length)
    return compact ? null : (
      <p className="text-sm text-muted-foreground">Aucune dépense datée.</p>
    )
  const maximum = trend.reduce((max, point) => Math.max(max, point.average), 1)
  const height = compact ? "h-24 w-full" : "h-[140px] w-full md:h-[220px]"
  return (
    <div>
      {!compact && (
        <p className="text-sm font-semibold tabular-nums">
          {focused === null
            ? "Débits par jour"
            : `${formattedDate(new Date(focused.time))} · ${euros.format(focused.average)}`}
        </p>
      )}
      <Suspense fallback={<Skeleton className={height} />}>
        <Chart
          trend={trend}
          daily
          domain={[0, maximum]}
          label="Débits par jour"
          className={height}
          interactive={!compact}
          onDayFocus={setFocused}
        />
      </Suspense>
    </div>
  )
}
