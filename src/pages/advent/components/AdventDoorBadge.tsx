import { JoseFigure } from "@/components/Jose"

// Small José waiting on the home page's ruby pill while today's door is shut.
export function AdventDoorBadge() {
  return (
    <span
      aria-hidden="true"
      className="flex size-7 content-in items-center justify-center rounded-full bg-rose-500/10 ring-1 ring-rose-500/25"
    >
      <JoseFigure
        mood="hint-beckon"
        tick={0}
        viewBox="36 62 128 132"
        className="size-6"
      />
    </span>
  )
}
