import type { CSSProperties } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { LockIcon, Tick02Icon } from "@hugeicons/core-free-icons"
import { useFirstVisit } from "@/hooks/useFirstVisit"
import { entranceRank } from "@/lib/motion"
import { cn } from "@/lib/utils"
import type { DoorView } from "../hooks/useAdventPage"

function doorLabel(door: DoorView): string {
  const base = `Case ${door.day}${door.mystery ? ", surprise" : ""}`
  if (door.state === "today") return `${base}, à ouvrir aujourd’hui`
  if (door.state === "late") {
    return `${base}, manquée, s’ouvre contre ${door.fee} rubis`
  }
  if (door.state === "opened") return `${base}, ouverte`
  if (door.state === "locked") return `${base}, pas encore ouverte`
  return `${base}, fermée`
}

// The 24 doors, in order: 4 columns on a phone, 6 from tablet width.
// Their colours live in `.advent-door` (advent.css), driven by data-state.
export function AdventGrid({
  doors,
  justOpened,
  onTap,
}: {
  doors: DoorView[]
  justOpened: number | null
  onTap: (door: DoorView) => void
}) {
  const first = useFirstVisit("advent")

  return (
    <ul className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
      {doors.map((door, index) => {
        const rank = first ? entranceRank(index) : null
        return (
          <li
            key={door.day}
            className={cn(rank !== null && "rise")}
            style={
              rank !== null ? ({ "--i": rank } as CSSProperties) : undefined
            }
          >
            <button
              type="button"
              onClick={() => onTap(door)}
              aria-label={doorLabel(door)}
              data-state={door.state}
              className={cn(
                "advent-door flex aspect-square w-full min-w-11 press flex-col items-center justify-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                justOpened === door.day &&
                  "animate-[door-open_0.3s_var(--ease-out)] motion-reduce:animate-none"
              )}
            >
              <span className="flex items-center gap-0.5">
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
              {door.state === "late" && (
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
