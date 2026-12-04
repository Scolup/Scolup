import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import {
  ArrowLeftIcon,
  GiftIcon,
  House01Icon,
  PineTreeIcon,
  SnowflakeIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, m, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogPortal } from "@/components/ui/dialog"
import { JoseFigure } from "@/components/Jose"
import { triggerHapticLight, triggerHapticReward } from "@/services/haptics"
import { CHALET_GIFTS } from "@/features/advent/calendar"
import { useAdvent } from "@/features/advent/useAdvent"
import { collectChaletGift } from "@/features/advent/advent"
import type { SimpleReward } from "@/features/shop/promoCodes"
import type { JoseMood } from "@/features/shop/vaultLines"
import type { createChalet, Viewpoint } from "./chaletScene"
import { JOSE_LINES, WELCOMES } from "./joseLines"
import { ChaletGiftReveal } from "./ChaletGiftReveal"
import "./chalet.css"

const FACES = {
  smile: "near",
  surprised: "thinking",
  proud: "hint",
  mischievous: "hint-wink",
  relaxed: "idle",
} as const satisfies Record<(typeof JOSE_LINES)[number]["mood"], JoseMood>

const ENTER = { opacity: 0, y: 10 }
const LEAVE = { opacity: 0, y: 5 }
const VISIBLE = { opacity: 1, y: 0 }
const EASE = [0.22, 1, 0.36, 1] as const
const GIFT_OPEN_MS = 1880

export function ChaletDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogPrimitive.Popup
          className="chalet-popup"
          finalFocus={() => document.getElementById("advent-invitation-door")}
        >
          <DialogPrimitive.Title className="sr-only">
            Le chalet de José
          </DialogPrimitive.Title>
          <ChaletView onClose={() => onOpenChange(false)} />
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  )
}

function ChaletView({ onClose }: { onClose: () => void }) {
  const { chaletGifts } = useAdvent()
  const host = useRef<HTMLDivElement>(null)
  const jose = useRef<HTMLButtonElement>(null)
  const glasses = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const leftHand = useRef<HTMLDivElement>(null)
  const rightHand = useRef<HTMLDivElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  const focusOnArrival = useRef(false)
  const scene = useRef<ReturnType<typeof createChalet> | null>(null)
  const visit = useRef(Math.floor(Math.random() * WELCOMES.length))
  const conversation = useRef(0)
  const claiming = useRef(false)
  const [view, setView] = useState<Viewpoint>("outside")
  const [arrived, setArrived] = useState<Viewpoint | null>("outside")
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    "loading"
  )
  const [hovered, setHovered] = useState<number | null>(null)
  const [gift, setGift] = useState<{
    id: number
    reward: SimpleReward | null
  } | null>(null)
  const giftOpen = gift !== null
  const [message, setMessage] = useState("")
  const [speech, setSpeech] = useState<(typeof JOSE_LINES)[number] | null>(null)
  const reducedMotion = useReducedMotion() ?? false
  const tween = { duration: reducedMotion ? 0 : 0.32, ease: EASE }
  const remaining = CHALET_GIFTS.length - chaletGifts.length

  function travel(next: Viewpoint, keyboard = false) {
    if (arrived === null || next === view) return
    triggerHapticLight()
    focusOnArrival.current = keyboard
    setArrived(null)
    setHovered(null)
    setMessage("")
    setSpeech(null)
    setView(next)
  }

  function greet() {
    triggerHapticLight()
    const line = JOSE_LINES[conversation.current++ % JOSE_LINES.length]
    setSpeech(
      line.mood === speech?.mood
        ? JOSE_LINES[conversation.current++ % JOSE_LINES.length]
        : line
    )
  }

  async function pickGift(id: number) {
    if (claiming.current || giftOpen || chaletGifts.includes(id)) return
    claiming.current = true
    setMessage("")
    try {
      triggerHapticLight()
      setGift({ id, reward: null })
      const [reward] = await Promise.all([
        collectChaletGift(id),
        new Promise((resolve) =>
          window.setTimeout(resolve, reducedMotion ? 0 : GIFT_OPEN_MS)
        ),
      ])
      if (reward) {
        triggerHapticReward()
        setGift({ id, reward })
      } else {
        setGift(null)
        setMessage("Ce cadeau n’est plus disponible.")
      }
    } catch {
      setGift(null)
      setMessage("Le cadeau n’a pas pu être ouvert. Réessaie dans un instant.")
    } finally {
      claiming.current = false
    }
  }

  const arrive = useEffectEvent((next: Viewpoint) => {
    setArrived(next)
    if (next === "room") setSpeech(WELCOMES[visit.current++ % WELCOMES.length])
  })
  const lookAtTree = useEffectEvent(() => travel("tree"))
  const onSceneGift = useEffectEvent((id: number) => void pickGift(id))
  const startScene = useEffectEvent((create: typeof createChalet) => {
    if (
      !host.current ||
      !jose.current ||
      !glasses.current ||
      !paper.current ||
      !leftHand.current ||
      !rightHand.current
    )
      return
    scene.current = create(
      host.current,
      {
        jose: jose.current,
        glasses: glasses.current,
        paper: paper.current,
        leftHand: leftHand.current,
        rightHand: rightHand.current,
      },
      {
        onArrival: (next) => arrive(next),
        onHover: setHovered,
        onSelectTree: () => lookAtTree(),
        onSelectGift: (id) => onSceneGift(id),
        onContextLost: () => setStatus("fallback"),
      },
      { view: "outside", opened: chaletGifts, reducedMotion, paused: giftOpen }
    )
    setStatus("ready")
  })

  useEffect(() => {
    let active = true
    ;(async () => {
      // If the dialog is closed, clean up any existing scene immediately
      if (!open) {
        scene.current?.dispose()
        scene.current = null
        setStatus("loading")
        return
      }
      try {
        const { createChalet } = await import("./chaletScene")
        if (active) {
          startScene(createChalet)
          setStatus("ready")
        }
      } catch {
        if (active) setStatus("fallback")
      }
    })()
    return () => {
      active = false
      scene.current?.dispose()
      scene.current = null
    }
  }, [open])

  useEffect(() => {
    if (status === "ready")
      scene.current?.setState({
        view,
        opened: chaletGifts,
        reducedMotion,
        paused: giftOpen,
      })
    if (status === "fallback" && arrived !== view) {
      const frame = requestAnimationFrame(() => arrive(view))
      return () => cancelAnimationFrame(frame)
    }
  }, [arrived, chaletGifts, giftOpen, reducedMotion, status, view])

  useEffect(() => {
    if (!arrived || !focusOnArrival.current) return
    action.current?.focus({ preventScroll: true })
    focusOnArrival.current = false
  }, [arrived])

  const backLabel =
    arrived === "outside"
      ? "Revenir au calendrier"
      : arrived === "room"
        ? "Sortir du chalet de José"
        : "Revenir voir José"

  return (
    <section
      className="chalet-stage"
      data-view={view}
      data-arrived={arrived}
      data-status={status}
    >
      <div
        ref={host}
        className="chalet-canvas"
        aria-hidden="true"
        hidden={status === "fallback"}
      />
      <div className="chalet-vignette" aria-hidden="true" />
      <div className="chalet-actors" inert={arrived !== "room"}>
        <button
          ref={jose}
          type="button"
          className="chalet-jose press"
          aria-label="Parler à José"
          onClick={greet}
        >
          <JoseFigure
            mood={speech ? FACES[speech.mood] : "idle"}
            tick={0}
            className="size-full"
          />
        </button>
        <div ref={glasses} className="chalet-glasses" aria-hidden="true">
          <i />
          <i />
          <span className="chalet-glasses-arm" />
          <span className="chalet-glasses-arm" />
        </div>
        <div ref={paper} className="chalet-newspaper" aria-hidden="true">
          <div className="chalet-newspaper-page">
            <span>La Gazette</span>
            <i />
          </div>
          <div className="chalet-newspaper-page">
            <span>Le chalet</span>
            <i />
          </div>
        </div>
        <div ref={leftHand} className="chalet-hand" aria-hidden="true" />
        <div ref={rightHand} className="chalet-hand" aria-hidden="true" />
      </div>

      <Button
        ref={action}
        size="icon"
        className="chalet-back"
        aria-label={backLabel}
        disabled={arrived === null}
        onClick={(event) => {
          if (arrived === "outside") onClose()
          else
            travel(arrived === "room" ? "outside" : "room", event.detail === 0)
        }}
      >
        <HugeiconsIcon icon={ArrowLeftIcon} aria-hidden="true" />
      </Button>

      <AnimatePresence mode="wait" initial={false}>
        {arrived && (
          <m.span
            key={arrived}
            className="chalet-view-icon"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={tween}
            aria-hidden="true"
          >
            <HugeiconsIcon
              icon={
                arrived === "tree"
                  ? PineTreeIcon
                  : arrived === "room"
                    ? House01Icon
                    : SnowflakeIcon
              }
            />
          </m.span>
        )}
      </AnimatePresence>

      {status === "fallback" && (
        <p className="chalet-fallback" role="status">
          La scène 3D est indisponible sur cet appareil.
        </p>
      )}

      <AnimatePresence initial={false}>
        {arrived === "outside" && (
          <m.div
            key="outside"
            className="chalet-exterior"
            initial={ENTER}
            animate={VISIBLE}
            exit={LEAVE}
            transition={tween}
          >
            <div className="chalet-heading">
              <h2>Le chalet de José</h2>
              <p>Touche la porte pour rentrer</p>
            </div>
            {status !== "loading" && (
              <button
                type="button"
                className="chalet-door-target"
                aria-label="Entrer dans le chalet de José"
                onClick={(event) => travel("room", event.detail === 0)}
              />
            )}
          </m.div>
        )}

        {arrived === "room" && (
          <button
            key="tree-target"
            type="button"
            className="chalet-tree-target"
            aria-label="Voir le sapin de Noël"
            onClick={(event) => travel("tree", event.detail === 0)}
          >
            {status === "fallback" && "Voir le sapin"}
          </button>
        )}

        {arrived === "room" && speech && (
          <m.div
            key="speech"
            className="chalet-speech-anchor"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={tween}
          >
            <div className="chalet-speech" role="status">
              <span>José</span>
              <AnimatePresence mode="wait" initial={false}>
                <m.p
                  key={speech.text}
                  initial={ENTER}
                  animate={VISIBLE}
                  exit={LEAVE}
                  transition={tween}
                >
                  {speech.text}
                </m.p>
              </AnimatePresence>
            </div>
          </m.div>
        )}

        {arrived === "tree" && (
          <m.div
            key="tree"
            className="chalet-tree-controls"
            initial={ENTER}
            animate={VISIBLE}
            exit={LEAVE}
            transition={tween}
          >
            <h2 className="chalet-tree-title">
              {hovered === null ? "Au pied du sapin" : `Cadeau n°${hovered}`}
            </h2>
            {(message || remaining === 0) && (
              <p className="chalet-tree-message" role="status">
                {message || "Tu as récupéré tous les cadeaux !"}
              </p>
            )}
            <div className="chalet-gift-targets">
              {CHALET_GIFTS.map(({ id }) => (
                <Button
                  key={id}
                  size="icon"
                  className="chalet-gift-target"
                  style={
                    {
                      "--gift-x": `var(--gift-${id}-target-x)`,
                      "--gift-y": `var(--gift-${id}-target-y)`,
                    } as CSSProperties
                  }
                  disabled={chaletGifts.includes(id)}
                  aria-label={`Cadeau n°${id}${chaletGifts.includes(id) ? ", déjà récupéré" : ""}`}
                  onFocus={() => setHovered(id)}
                  onBlur={() => setHovered(null)}
                  onClick={() => void pickGift(id)}
                >
                  <HugeiconsIcon icon={GiftIcon} aria-hidden="true" />
                  <span>{id}</span>
                </Button>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {gift && (
        <ChaletGiftReveal
          id={gift.id}
          reward={gift.reward}
          onClose={() => setGift(null)}
        />
      )}
    </section>
  )
}
