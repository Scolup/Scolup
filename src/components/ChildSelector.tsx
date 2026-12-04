import type { FamilyChild } from "litedirecte"
import { useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { UserGroupIcon } from "@hugeicons/core-free-icons"
import { Button } from "./ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "./ui/popover"
import { ProfileAvatar } from "./ProfileAvatar"

export function ChildSelector({
  children,
  childId,
  busy,
  error,
  onSelect,
  inChildSpace,
  onFamily,
}: {
  children: FamilyChild[]
  childId?: number
  busy: boolean
  error: string | null
  onSelect: (id: number) => Promise<boolean>
  inChildSpace: boolean
  onFamily: () => void
}) {
  const [open, setOpen] = useState(false)
  const child = inChildSpace
    ? children.find((item) => item.id === childId)
    : undefined
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label="Choisir le compte"
        className="relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 p-2 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <HugeiconsIcon
          icon={UserGroupIcon}
          className="size-5"
          aria-hidden="true"
        />
        <span className="max-w-full truncate">
          {child?.prenom || "Comptes"}
        </span>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={10}
        className="gap-1"
      >
        <PopoverTitle className="px-2 pb-2">Choisir le compte</PopoverTitle>
        <Button
          type="button"
          className="min-h-11 justify-start"
          variant={inChildSpace ? "ghost" : "secondary"}
          aria-pressed={!inChildSpace}
          onClick={() => {
            onFamily()
            setOpen(false)
          }}
        >
          <HugeiconsIcon
            icon={UserGroupIcon}
            className="size-5"
            aria-hidden="true"
          />
          Espace famille
        </Button>
        {children.map((item) => {
          const active = inChildSpace && childId === item.id
          const name =
            [item.prenom, item.nom].filter(Boolean).join(" ") || "Élève"
          return (
            <Button
              key={item.id}
              type="button"
              disabled={busy}
              className="min-h-11 justify-start gap-2"
              variant={active ? "secondary" : "ghost"}
              aria-pressed={active}
              onClick={async () => {
                if (await onSelect(item.id)) setOpen(false)
              }}
            >
              <ProfileAvatar name={name} photo={item.photo} />
              <span className="truncate">{name}</span>
            </Button>
          )
        })}
        {error && (
          <p role="alert" className="px-2 pt-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}
