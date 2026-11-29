import { HugeiconsIcon } from "@hugeicons/react"
import { GiftIcon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { Jose } from "@/components/Jose"
import { JoseBubble } from "@/components/JoseBubble"
import { RewardReveal } from "@/components/RewardReveal"
import { ADVENT_DOORS } from "@/features/advent/calendar"
import type { DoorSheet as DoorSheetState } from "../hooks/useAdventPage"

// What opens on a door. A missed door first states its price (José, or the
// button, validates it); an open door shows what it held.
export function DoorSheet({
  sheet,
  open,
  rubies,
  lateText,
  onOpenChange,
  onConfirm,
  onReplay,
  onSeeShop,
}: {
  sheet: DoorSheetState | null
  open: boolean
  rubies: number
  lateText: string
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  onReplay: () => void
  onSeeShop: () => void
}) {
  const door = ADVENT_DOORS.find((entry) => entry.day === sheet?.day)
  const reward = sheet?.result?.reward
  const message = door?.message
  const missing = sheet ? Math.max(0, sheet.fee - rubies) : 0

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <DrawerTitle className="flex items-center justify-center gap-2 text-lg font-semibold text-card-foreground">
            <HugeiconsIcon
              icon={GiftIcon}
              className="size-5"
              aria-hidden="true"
            />
            Case du {sheet?.day} décembre
          </DrawerTitle>

          <div className="mt-4 flex flex-col gap-4">
            <JoseBubble
              text={reward ? (message ?? "") : lateText}
              tick={sheet?.tick ?? 0}
            />
            <Jose
              mood={reward ? "happy" : "hint-wink"}
              tick={sheet?.tick ?? 0}
              busy={sheet?.busy ?? false}
              onTouch={reward ? onReplay : onConfirm}
              label={
                reward
                  ? "José. Touche-le pour le revoir sauter de joie."
                  : `José. Touche-le pour ouvrir la case contre ${sheet?.fee} rubis.`
              }
            />
            {reward ? (
              <>
                {door?.mystery && (
                  <p className="text-center text-xs font-medium text-muted-foreground">
                    Coffre surprise
                  </p>
                )}
                <RewardReveal
                  reward={reward}
                  onDone={() => onOpenChange(false)}
                  onSeeShop={onSeeShop}
                />
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    className="h-11 flex-1"
                  >
                    Plus tard
                  </Button>
                  <Button
                    onClick={onConfirm}
                    disabled={missing > 0 || sheet?.busy}
                    className="h-11 flex-1"
                  >
                    Ouvrir · {sheet?.fee} rubis
                  </Button>
                </div>
                {missing > 0 && (
                  <p className="text-center text-xs text-muted-foreground">
                    Il te manque {missing} rubis.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
