import { useEffect, useRef, useState } from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { GiftIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogPortal } from "@/components/ui/dialog"
import { JoseChristmasHat } from "@/components/Jose"
import { JOSE_CHRISTMAS_HAT } from "@/features/shop/decoThemes"
import type { SimpleReward } from "@/features/shop/promoCodes"
import { shopItemIcon, SHOP_ITEMS } from "@/features/shop/shopRules"

export function ChaletGiftReveal({
  id,
  reward,
  onClose,
}: {
  id: number
  reward: SimpleReward | null
  onClose: () => void
}) {
  const done = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (reward) done.current?.focus({ preventScroll: true })
  }, [reward])
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && reward) onClose()
      }}
    >
      <DialogPortal>
        <DialogPrimitive.Backdrop
          forceRender
          className="chalet-gift-backdrop"
        />
        <DialogPrimitive.Popup
          className="chalet-gift-reveal"
          initialFocus={false}
        >
          <DialogPrimitive.Title className="sr-only">
            Cadeau n°{id}
          </DialogPrimitive.Title>
          {reward ? (
            <>
              <div className="chalet-gift-flash" aria-hidden="true" />
              <div className="chalet-gift-result">
                <GiftReward reward={reward} />
              </div>
              <Button
                ref={done}
                onClick={onClose}
                className="chalet-gift-done h-11 w-full"
              >
                Merci José !
              </Button>
            </>
          ) : (
            <div
              className="chalet-gift-opening"
              role="status"
              aria-label="Ouverture du cadeau"
            >
              <GiftPreview id={id} />
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  )
}

function GiftPreview({ id }: { id: number }) {
  const host = useRef<HTMLDivElement>(null)
  const [rendered, setRendered] = useState(false)
  useEffect(() => {
    let active = true
    let dispose: (() => void) | undefined
    void import("./giftPreview")
      .then(({ renderGiftPreview }) => {
        if (!active || !host.current) return
        dispose = renderGiftPreview(host.current, id)
        setRendered(true)
      })
      .catch(() => {})
    return () => {
      active = false
      dispose?.()
    }
  }, [id])
  return (
    <div className="chalet-gift-model" aria-hidden="true">
      <div ref={host} />
      {!rendered && <HugeiconsIcon icon={GiftIcon} />}
    </div>
  )
}

function GiftReward({ reward }: { reward: SimpleReward }) {
  if (reward.kind === "rubies")
    return (
      <>
        <img className="chalet-gift-ruby" src="/ruby.svg" alt="" />
        <p>+{reward.amount} rubis</p>
      </>
    )
  if (reward.itemId === JOSE_CHRISTMAS_HAT)
    return (
      <>
        <span className="chalet-gift-swatch chalet-gift-hat">
          <svg aria-hidden="true" viewBox="130 60 68 58">
            <JoseChristmasHat />
          </svg>
        </span>
        <p>Bonnet de Noël de José</p>
      </>
    )
  const item = SHOP_ITEMS.find(({ id }) => id === reward.itemId)
  if (!item) return null
  const icon = shopItemIcon(item)?.icon
  return (
    <>
      <span
        className="chalet-gift-swatch"
        style={{
          backgroundColor: item.color,
          backgroundImage: item.image,
          color: item.foreground,
        }}
      >
        {icon && <HugeiconsIcon icon={icon} aria-hidden="true" />}
      </span>
      <p>
        {reward.kind === "price"
          ? `Couleur ${item.label} à ${reward.price} rubis`
          : item.label}
      </p>
    </>
  )
}
