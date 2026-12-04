import { HugeiconsIcon } from "@hugeicons/react"
import { m } from "motion/react"
import {
  ArrowRightIcon,
  GiftIcon,
  Mail01Icon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { Jose } from "@/components/Jose"
import { JoseBubble } from "@/components/JoseBubble"
import { RewardReveal } from "@/components/RewardReveal"
import { ADVENT_DOORS } from "@/features/advent/calendar"
import { SPRING_POP } from "@/lib/motion"
import type { DoorSheet as DoorSheetState } from "../hooks/useAdventPage"

// What opens on a door. A missed door first states its price, when there is
// one (José, or the button, validates it); an open door shows what it held.
export function DoorSheet({
  sheet,
  open,
  rubies,
  lateText,
  returningToChalet,
  giftsRemaining,
  onOpenChange,
  onConfirm,
  onReplay,
  onSeeShop,
  onAcceptInvitation,
}: {
  sheet: DoorSheetState | null
  open: boolean
  rubies: number
  lateText: string
  returningToChalet: boolean
  giftsRemaining: number
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  onReplay: () => void
  onSeeShop: () => void
  onAcceptInvitation: () => void
}) {
  const door = ADVENT_DOORS.find((entry) => entry.day === sheet?.day)
  const reward = sheet?.result?.reward
  const invitation = reward?.kind === "chalet-invitation"
  const gifts = giftsRemaining === 1 ? "cadeau" : "cadeaux"
  const reminder =
    giftsRemaining === 1
      ? "Je le garde pour moi sinon…"
      : "Je les garde pour moi sinon…"
  const message =
    invitation && returningToChalet
      ? `T’as oublié ${giftsRemaining} ${gifts} ! ${reminder}`
      : door?.message
  const missing = sheet ? Math.max(0, sheet.fee - rubies) : 0

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <DrawerTitle className="flex items-center justify-center gap-2 text-lg font-semibold text-card-foreground">
            <HugeiconsIcon
              icon={invitation ? Mail01Icon : GiftIcon}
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
                  : sheet?.fee
                    ? `José. Touche-le pour ouvrir la case contre ${sheet.fee} rubis.`
                    : "José. Touche-le pour ouvrir la case."
              }
            />
            {reward?.kind === "chalet-invitation" ? (
              <div className="flex flex-col gap-4">
                <m.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRING_POP}
                  className="flex flex-col items-center gap-3 rounded-3xl bg-primary/10 px-5 py-6 text-center"
                >
                  <HugeiconsIcon
                    icon={Mail01Icon}
                    strokeWidth={1.4}
                    className="size-14"
                    aria-hidden="true"
                  />
                  <p className="text-xl font-semibold text-foreground">
                    Lettre d'invitation
                  </p>
                </m.div>
                <Button className="h-11 w-full" onClick={onAcceptInvitation}>
                  {returningToChalet
                    ? giftsRemaining === 1
                      ? "Récupérer ton cadeau restant"
                      : `Récupérer tes ${giftsRemaining} cadeaux restants`
                    : "Accepter l'invitation de José"}
                  <HugeiconsIcon icon={ArrowRightIcon} aria-hidden="true" />
                </Button>
              </div>
            ) : reward ? (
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
                    {sheet?.fee ? `Ouvrir · ${sheet.fee} rubis` : "Ouvrir"}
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
