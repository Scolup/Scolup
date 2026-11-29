import "./advent.css"
import { Jose } from "@/components/Jose"
import { JoseBubble } from "@/components/JoseBubble"
import { ADVENT_DAYS } from "@/features/advent/calendar"
import { AdventGrid } from "./components/AdventGrid"
import { DoorSheet } from "./components/DoorSheet"
import type { useAdventPage } from "./hooks/useAdventPage"

// The calendar sits in the rubies hub's Avent tab: José, his doors and the
// price note, without the frame of a standalone screen.
export function AdventView({
  page,
}: {
  page: ReturnType<typeof useAdventPage>
}) {
  const openedCount = page.doors.filter(
    (door) => door.state === "opened"
  ).length

  return (
    <div className="flex flex-col gap-5 pt-5">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-3 px-4">
        <JoseBubble text={page.speech.text} tick={page.speech.tick} />
        <Jose
          mood={page.speech.mood}
          tick={page.speech.tick}
          busy={false}
          onTouch={page.teaseJose}
          label="José, gardien du calendrier. Touche-le pour l’entendre."
          className="size-24"
        />
      </div>

      <section
        aria-label="Calendrier de l’Avent"
        className="mx-auto w-full max-w-2xl px-4 pb-4"
      >
        <div className="flex items-center justify-between gap-2 pb-3">
          <h2 className="text-sm font-medium text-foreground">
            Calendrier de l’Avent
          </h2>
          <span className="text-xs text-muted-foreground">
            {openedCount}/{ADVENT_DAYS} ouvertes
          </span>
        </div>
        <AdventGrid
          doors={page.doors}
          justOpened={page.justOpened}
          onTap={page.tapDoor}
        />
      </section>

      <DoorSheet
        sheet={page.sheet}
        open={page.sheetOpen}
        rubies={page.rubies}
        lateText={page.lateText}
        onOpenChange={(open) => !open && page.closeSheet()}
        onConfirm={page.confirm}
        onReplay={page.replay}
        onSeeShop={page.openShop}
      />
    </div>
  )
}
