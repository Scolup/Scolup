import { AppToast } from "@/components/AppToast"
import { adventActive } from "@/features/advent/calendar"
import { AdventView } from "./AdventView"
import { useAdventPage } from "./hooks/useAdventPage"

// The single doorway between the calendar and the rest of the app. Everything
// season-specific lives here, in pages/advent and in features/advent; see
// features/advent/README.md to remove the calendar after the season.
export const ADVENT_TAB = "advent"
export const adventTab = { value: ADVENT_TAB, label: "Avent" } as const

export function adventTabActive(now: Date): boolean {
  return adventActive(now)
}

export function AdventTab({ onSeeShop }: { onSeeShop: () => void }) {
  const page = useAdventPage({ onSeeShop })
  return (
    <>
      <AdventView page={page} />
      <AppToast
        message={page.notice?.text ?? null}
        tone={page.notice?.tone}
        onClose={page.dismissNotice}
      />
    </>
  )
}
