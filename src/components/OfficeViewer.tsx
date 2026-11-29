import { useEffect, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { LoaderCircleIcon } from "@hugeicons/core-free-icons"
import { InlineError } from "./InlineError"

export type OfficeFormat = "docx" | "xlsx" | "pptx"

interface OfficeView {
  load(source: ArrayBuffer): Promise<void>
  destroy(): void
}

// Les trois entry points sont importés à la demande : chaque format embarque
// son propre moteur WASM, inutile aux autres aperçus.
async function createViewer(
  format: OfficeFormat,
  container: HTMLElement
): Promise<OfficeView> {
  if (format === "docx") {
    const { DocxScrollViewer } = await import("@silurus/ooxml/docx")
    return new DocxScrollViewer(container, { progressiveLayout: true })
  }
  if (format === "xlsx") {
    const { XlsxViewer } = await import("@silurus/ooxml/xlsx")
    return new XlsxViewer(container)
  }
  const { PptxScrollViewer } = await import("@silurus/ooxml/pptx")
  return new PptxScrollViewer(container, { progressiveLayout: true })
}

export function OfficeViewer({
  blob,
  format,
}: {
  blob: Blob
  format: OfficeFormat
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let cancelled = false
    let viewer: OfficeView | undefined
    setLoading(true)
    setFailed(false)

    void (async () => {
      try {
        const source = await blob.arrayBuffer()
        const created = await createViewer(format, container)
        viewer = created
        if (cancelled) {
          created.destroy()
          return
        }
        await created.load(source)
        if (!cancelled) setLoading(false)
      } catch {
        if (!cancelled) {
          setFailed(true)
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
      viewer?.destroy()
    }
  }, [blob, format])

  return (
    <div className="absolute inset-0 box-border pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <div ref={containerRef} className="size-full overflow-hidden" />
      {loading && !failed && (
        <div
          role="status"
          className="absolute inset-0 flex items-center justify-center gap-3 bg-neutral-950 text-sm text-white/70"
        >
          <HugeiconsIcon
            icon={LoaderCircleIcon}
            className="size-5 animate-spin"
            aria-hidden="true"
          />
          Préparation de l’aperçu…
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-neutral-950 p-4">
          <InlineError
            className="max-w-sm"
            title="Aperçu indisponible"
            message="Ce document ne s’affiche pas ici. Télécharge le fichier pour l’ouvrir."
          />
        </div>
      )}
    </div>
  )
}
