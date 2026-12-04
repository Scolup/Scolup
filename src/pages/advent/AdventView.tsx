import "./advent.css"
import { Jose } from "@/components/Jose"
import { JoseBubble } from "@/components/JoseBubble"
import { AdventGrid } from "./components/AdventGrid"
import { DoorSheet } from "./components/DoorSheet"
import type { useAdventPage } from "./hooks/useAdventPage"

// The calendar sits in the rubies hub's Avent tab: José, his doors and the
// price note, without the frame of a standalone screen.
export function AdventView({
  page,
  onAcceptInvitation,
}: {
  page: ReturnType<typeof useAdventPage>
  onAcceptInvitation: () => void
}) {
  return (
    <div className="advent-layout">
      <section className="advent-calendar">
        <div className="advent-calendar-info">
          {page.offline && (
            <p role="status" className="advent-note">
              Reconnecte-toi pour ouvrir les cases.
            </p>
          )}
        </div>
        <div className="advent-scene">
          <AdventGrid
            doors={page.doors}
            justOpened={page.justOpened}
            onTap={page.tapDoor}
          />

          <aside className="advent-jose">
            <JoseBubble text={page.speech.text} tick={page.speech.tick} />
            <Jose
              mood={page.speech.mood}
              tick={page.speech.tick}
              busy={false}
              onTouch={page.teaseJose}
              label="José, gardien du calendrier. Touche-le pour l'entendre."
              className="advent-jose-mascot"
            />
          </aside>
        </div>
      </section>

      <DoorSheet
        sheet={page.sheet}
        open={page.sheetOpen}
        rubies={page.rubies}
        lateText={page.lateText}
        returningToChalet={page.chaletVisited}
        giftsRemaining={page.giftsRemaining}
        onOpenChange={(open) => !open && page.closeSheet()}
        onConfirm={page.confirm}
        onReplay={page.replay}
        onSeeShop={page.openShop}
        onAcceptInvitation={onAcceptInvitation}
      />
    </div>
  )
}
