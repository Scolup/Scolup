import { childView } from "@/features/family/childView"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router"
import { formatDistanceToNowStrict } from "date-fns"
import { fr } from "date-fns/locale/fr"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowRight01Icon, MailOpen01Icon } from "@hugeicons/core-free-icons"
import { triggerHapticLight } from "@/services/haptics"
import { useAsync } from "@/hooks/useAsync"
import { useDelayedLoading } from "@/hooks/useDelayedLoading"
import { useLiveRefresh } from "@/hooks/useLiveRefresh"
import { fetchInbox } from "@/pages/messages/fetchInbox"
import type { Message } from "@/pages/messages/types"
import { WidgetSkeleton } from "./WidgetSkeleton"
import { WidgetEmpty, WidgetError } from "./WidgetState"
import { useSplashTask } from "@/services/splash"

const NO_MESSAGES: Message[] = []

export function MessagesWidget({ recent = false }: { recent?: boolean }) {
  const navigate = useNavigate()
  const [reloadKey, setReloadKey] = useState(0)
  const liveMessages = useLiveRefresh("messages")
  const childId = childView.use()
  const { data, error, loading } = useAsync(
    () => fetchInbox(childId),
    [childId, liveMessages, reloadKey]
  )

  const unread = useMemo(
    () =>
      (data ?? NO_MESSAGES)
        .filter((message) => recent || message.unread)
        .sort((a, b) => (b.time?.getTime() ?? 0) - (a.time?.getTime() ?? 0))
        .slice(0, 3),
    [data, recent]
  )

  useSplashTask(loading && !recent)
  const showSkeleton = useDelayedLoading(loading)

  if (error)
    return <WidgetError onRetry={() => setReloadKey((key) => key + 1)} />
  if (loading) {
    if (!showSkeleton) {
      return (
        <section
          aria-hidden="true"
          className="min-h-[76px] rounded-3xl border border-border/70 bg-card"
        />
      )
    }
    return <WidgetSkeleton />
  }
  if (unread.length === 0)
    return (
      <WidgetEmpty
        icon={MailOpen01Icon}
        title={recent ? "Aucun message récent" : "Tout est lu"}
        hint={
          recent
            ? "Les nouveaux messages apparaîtront ici."
            : "Tu n’as aucun message non lu."
        }
      />
    )

  return (
    <section
      aria-label={recent ? "Derniers messages" : "Messages non lus"}
      className="flex content-in flex-col gap-1.5 rounded-3xl border border-border/70 bg-card p-4"
    >
      <button
        type="button"
        onClick={() => {
          triggerHapticLight()
          navigate("/messages")
        }}
        className="flex min-h-11 press-lg items-center justify-between gap-2 rounded-2xl px-3.5 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <span className="truncate text-sm font-semibold text-card-foreground">
          Messages
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          {!recent && `${unread.length} non lu${unread.length > 1 ? "s" : ""}`}
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            className="size-4"
            aria-hidden="true"
          />
        </span>
      </button>
      {unread.map((message) => (
        <button
          key={message.id}
          type="button"
          onClick={() => {
            triggerHapticLight()
            navigate(`/messages?message=${message.id}`)
          }}
          className="flex min-h-12 press-lg items-center gap-2.5 rounded-2xl bg-input/50 px-3.5 py-2.5 text-left outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary-text"
          >
            {message.initials ?? "?"}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-card-foreground">
              {message.subject || "Sans objet"}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {message.sender}
              {message.time instanceof Date &&
                ` · ${formatDistanceToNowStrict(message.time, { addSuffix: true, locale: fr })}`}
            </span>
          </span>
          {message.unread && (
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-unread"
            />
          )}
        </button>
      ))}
    </section>
  )
}
