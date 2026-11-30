import "./advent.css"
import {
  CandyCaneIcon,
  GiftIcon,
  PineTreeIcon,
  SnowflakeIcon,
  StarsIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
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
      <section aria-labelledby="advent-title" className="advent-calendar">
        <div className="advent-calendar-info">
          <h2 id="advent-title" className="advent-title">
            Calendrier de l'Avent
          </h2>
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
            <div aria-hidden="true" className="advent-ornaments">
              <HugeiconsIcon
                icon={StarsIcon}
                className="advent-ornament advent-ornament-stars"
                strokeWidth={1.55}
              />
              <HugeiconsIcon
                icon={CandyCaneIcon}
                className="advent-ornament advent-ornament-cane"
                strokeWidth={1.55}
              />
              <HugeiconsIcon
                icon={SnowflakeIcon}
                className="advent-ornament advent-ornament-snow"
                strokeWidth={1.55}
              />
              <HugeiconsIcon
                icon={GiftIcon}
                className="advent-ornament advent-ornament-gift"
                strokeWidth={1.55}
              />
              <HugeiconsIcon
                icon={PineTreeIcon}
                className="advent-ornament advent-ornament-tree"
                strokeWidth={1.55}
              />
            </div>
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
