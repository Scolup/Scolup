import { RichHtml } from "@/components/RichHtml"
import { cn } from "@/lib/utils"

// José's speech bubble. `tick` re-keys the text so each new line fades in;
// `hint` italicises the lines he whispers.
export function JoseBubble({
  text,
  tick,
  hint = false,
}: {
  text: string
  tick: number
  hint?: boolean
}) {
  return (
    <div
      role="status"
      className="relative flex min-h-20 flex-col items-center justify-center rounded-2xl bg-muted px-4 py-3 text-center"
    >
      <RichHtml
        key={tick}
        as="p"
        html={text}
        className={cn("content-in text-sm text-foreground", hint && "italic")}
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-muted"
      />
    </div>
  )
}
