import { useEffect, useState } from "react"
import { InlineError } from "./InlineError"

export type MediaKind = "video" | "audio"

export function MediaPreview({
  blob,
  kind,
  name,
  onClose,
}: {
  blob: Blob
  kind: MediaKind
  name: string
  onClose: () => void
}) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    const url = URL.createObjectURL(blob)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])

  if (failed) {
    return (
      <div className="flex items-center justify-center p-4">
        <InlineError
          className="max-w-sm"
          title="Lecture impossible"
          message="Ce fichier ne peut pas être lu ici. Télécharge-le pour l’ouvrir."
          onRetry={onClose}
          actionLabel="Fermer"
        />
      </div>
    )
  }

  if (!src) return null

  if (kind === "video") {
    return (
      <div className="absolute inset-0 box-border flex items-center justify-center px-3 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <video
          src={src}
          controls
          playsInline
          preload="metadata"
          aria-label={name}
          onError={() => setFailed(true)}
          className="max-h-full w-full rounded-lg bg-black object-contain"
        />
      </div>
    )
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center px-6 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="w-full max-w-md rounded-2xl bg-neutral-900 p-4">
        <audio
          src={src}
          controls
          preload="metadata"
          aria-label={name}
          onError={() => setFailed(true)}
          className="w-full"
        />
      </div>
    </div>
  )
}
