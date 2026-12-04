import type { CSSProperties } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import {
  BellRingIcon,
  CandyCaneIcon,
  CookieIcon,
  GiftIcon,
  IceSkatingIcon,
  LockIcon,
  MoonStarIcon,
  PineTreeIcon,
  SnowflakeIcon,
  SocksIcon,
  StarIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { CHALET_INVITATION_DAY } from "@/features/advent/calendar"
import type { DoorView } from "../hooks/useAdventPage"

function doorLabel(door: DoorView): string {
  const base = `Case ${door.day}${door.mystery ? ", surprise" : ""}`
  if (door.state === "today") return `${base}, à ouvrir aujourd’hui`
  if (door.state === "late") {
    return door.fee > 0
      ? `${base}, manquée, s’ouvre contre ${door.fee} rubis`
      : `${base}, manquée, s’ouvre gratuitement`
  }
  if (door.state === "opened") return `${base}, ouverte`
  if (door.state === "locked") return `${base}, pas encore ouverte`
  return `${base}, fermée`
}

// These positions interleave both sides of José and fill all rows on mobile.
const DISPLAY_ORDER = [
  11, 23, 16, 4, 8, 1, 20, 22, 15, 12, 6, 10, 5, 14, 18, 17, 24, 9, 13, 19, 2,
  21, 3, 7,
]

type DoorArt = {
  paper: "cream" | "red" | "sage" | "pine" | "gold" | "plum"
  icon: typeof GiftIcon
}

const DOOR_ART: Record<number, DoorArt> = {
  1: { paper: "pine", icon: StarIcon },
  2: { paper: "gold", icon: BellRingIcon },
  3: { paper: "red", icon: PineTreeIcon },
  4: { paper: "cream", icon: CandyCaneIcon },
  5: { paper: "red", icon: GiftIcon },
  6: { paper: "cream", icon: CookieIcon },
  7: { paper: "sage", icon: SnowflakeIcon },
  8: { paper: "sage", icon: GiftIcon },
  9: { paper: "sage", icon: IceSkatingIcon },
  10: { paper: "pine", icon: PineTreeIcon },
  11: { paper: "plum", icon: GiftIcon },
  12: { paper: "sage", icon: SocksIcon },
  13: { paper: "cream", icon: StarIcon },
  14: { paper: "cream", icon: CookieIcon },
  15: { paper: "gold", icon: GiftIcon },
  16: { paper: "red", icon: StarIcon },
  17: { paper: "plum", icon: GiftIcon },
  18: { paper: "cream", icon: CandyCaneIcon },
  19: { paper: "sage", icon: GiftIcon },
  20: { paper: "red", icon: BellRingIcon },
  21: { paper: "pine", icon: MoonStarIcon },
  22: { paper: "pine", icon: SnowflakeIcon },
  23: { paper: "gold", icon: GiftIcon },
  [CHALET_INVITATION_DAY]: { paper: "red", icon: PineTreeIcon },
}

export function AdventGrid({
  doors,
  justOpened,
  onTap,
}: {
  doors: DoorView[]
  justOpened: number | null
  onTap: (door: DoorView) => void
}) {
  const byDay = new Map(doors.map((door) => [door.day, door]))

  return (
    <ul className="advent-grid" role="list">
      {DISPLAY_ORDER.map((day, index) => {
        const door = byDay.get(day)
        if (!door) return null
        const art = DOOR_ART[day]
        return (
          <li
            key={door.day}
            className="advent-drop"
            data-size={door.size}
            style={{ "--drop-i": Math.min(index, 11) } as CSSProperties}
          >
            <button
              type="button"
              id={
                day === CHALET_INVITATION_DAY
                  ? "advent-invitation-door"
                  : undefined
              }
              onClick={() => onTap(door)}
              aria-label={doorLabel(door)}
              aria-disabled={door.unavailable || undefined}
              data-state={door.state}
              data-paper={art.paper}
              className={cn(
                "advent-door press",
                justOpened === door.day &&
                  "animate-[door-open_0.3s_var(--ease-out)] motion-reduce:animate-none"
              )}
            >
              {door.state !== "opened" && (
                <HugeiconsIcon
                  icon={art.icon}
                  className="advent-door-art"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              )}
              <span className="advent-door-number">
                {door.day}
                {door.mystery && door.state !== "opened" && (
                  <span aria-hidden="true" className="-mt-1 text-xs opacity-60">
                    ?
                  </span>
                )}
              </span>
              {door.state === "opened" && (
                <HugeiconsIcon
                  icon={Tick02Icon}
                  strokeWidth={2}
                  className="size-3 opacity-80"
                  aria-hidden="true"
                />
              )}
              {door.state === "locked" && (
                <HugeiconsIcon
                  icon={LockIcon}
                  strokeWidth={2}
                  className="size-3.5 opacity-50"
                  aria-hidden="true"
                />
              )}
              {door.state === "late" && door.fee > 0 && (
                <span className="advent-fee">
                  <img
                    src="/ruby.svg"
                    alt=""
                    aria-hidden="true"
                    className="size-3"
                  />
                  {door.fee}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
