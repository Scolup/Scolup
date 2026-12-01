import { GiftIcon } from "@hugeicons/core-free-icons"
import { AppToast } from "@/components/AppToast"
import {
  ADVENT_DAYS,
  ADVENT_TAB,
  adventActive,
} from "@/features/advent/calendar"
import { useAdvent } from "@/features/advent/useAdvent"
import { recordChaletVisit } from "@/features/advent/advent"
import { AdventView } from "./AdventView"
import { useAdventPage } from "./hooks/useAdventPage"

// The single doorway between the calendar and the rest of the app. Everything
// season-specific lives here, in pages/advent and in features/advent; see
// features/advent/README.md to remove the calendar after the season.
export const adventTab = {
  value: ADVENT_TAB,
  label: "Avent",
  icon: GiftIcon,
} as const

export function adventTabActive(now: Date): boolean {
  return import.meta.env.DEV || adventActive(now)
}

export function AdventOpenedCount() {
  const { opened, ready } = useAdvent()

  return (
    <div
      role="status"
      aria-busy={!ready}
      className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-border px-3 text-sm font-medium whitespace-nowrap tabular-nums sm:px-3.5"
    >
      <span>
        {ready ? opened.length : "…"}/{ADVENT_DAYS} ouvertes
      </span>
    </div>
  )
}

export function AdventTab({
  onSeeShop,
  onAcceptInvitation,
}: {
  onSeeShop: () => void
  onAcceptInvitation: () => void
}) {
  const page = useAdventPage({ onSeeShop })
  return (
    <>
      <AdventView
        page={page}
        onAcceptInvitation={() => {
          page.closeSheet()
          if (!page.chaletVisited)
            void recordChaletVisit().catch((error: unknown) => {
              console.warn(
                "Impossible d’enregistrer l’invitation au chalet",
                error
              )
            })
          onAcceptInvitation()
        }}
      />
      <AppToast
        message={page.notice?.text ?? null}
        tone={page.notice?.tone}
        onClose={page.dismissNotice}
      />
    </>
  )
}
