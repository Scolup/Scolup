import { useCallback, useEffect, useRef, useState } from "react"
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  PDFPageProxy,
  RenderTask,
} from "pdfjs-dist"
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import { HugeiconsIcon } from "@hugeicons/react"
import { LoaderCircleIcon } from "@hugeicons/core-free-icons"
import { errorMessage } from "@/services/errors"

interface PdfPageInfo {
  number: number
  page: PDFPageProxy
  width: number
  height: number
}

// Au-delà, le canvas devient plus coûteux à peindre qu'à lire.
const MAX_CANVAS_PIXELS = 6_000_000

function PageCanvas({
  info,
  renderZoom,
}: {
  info: PdfPageInfo
  renderZoom: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false

    // On rend à la taille affichée (zoom compris), avec un plafond de pixels
    // pour les grandes pages très graphiques.
    const width = canvas.clientWidth || info.width
    const displayWidth = width * renderZoom
    const displayHeight = ((width * info.height) / info.width) * renderZoom
    const maxDpr = Math.sqrt(
      MAX_CANVAS_PIXELS / Math.max(1, displayWidth * displayHeight)
    )
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.max(0.75, maxDpr)
    )
    const viewport = info.page.getViewport({
      scale: (width / info.width) * dpr * renderZoom,
    })
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)

    const task: RenderTask = info.page.render({ canvas, viewport })
    void task.promise.catch(() => {
      if (!cancelled) setFailed(true)
    })

    return () => {
      cancelled = true
      task.cancel()
    }
  }, [info, renderZoom])

  if (failed) {
    return (
      <p className="p-4 text-center text-xs text-neutral-500">
        Page indisponible
      </p>
    )
  }

  return <canvas ref={canvasRef} className="block size-full bg-white" />
}

function PdfPage({
  number,
  ratio,
  renderZoom,
  getPageInfo,
}: {
  number: number
  ratio: number
  renderZoom: number
  getPageInfo: (number: number) => Promise<PdfPageInfo>
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [info, setInfo] = useState<PdfPageInfo | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "600px 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || info || failed) return
    let cancelled = false
    getPageInfo(number)
      .then((next) => {
        if (!cancelled) setInfo(next)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [visible, info, failed, number, getPageInfo])

  if (failed) {
    return (
      <p className="mx-auto py-12 text-center text-xs text-neutral-500">
        Page {number} indisponible
      </p>
    )
  }

  // En attendant la page réelle, on utilise le ratio de la première.
  const pageRatio = info ? info.width / info.height : ratio
  const width = pageRatio >= 1 ? 100 : pageRatio * 100

  return (
    <div
      ref={ref}
      className="mx-auto overflow-hidden bg-white shadow-lg shadow-black/20"
      style={{
        width: `${width}%`,
        aspectRatio: info ? `${info.width} / ${info.height}` : pageRatio,
      }}
    >
      {visible && info && <PageCanvas info={info} renderZoom={renderZoom} />}
    </div>
  )
}

export function PdfViewer({
  blob,
  renderZoom,
}: {
  blob: Blob
  renderZoom: number
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [ratio, setRatio] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const pages = useRef(new Map<number, PdfPageInfo>())

  const getPageInfo = useCallback(
    async (number: number) => {
      const cached = pages.current.get(number)
      if (cached) return cached
      if (!pdf) throw new Error("PDF non chargé")
      const page = await pdf.getPage(number)
      const { width, height } = page.getViewport({ scale: 1 })
      const info = { number, page, width, height }
      pages.current.set(number, info)
      return info
    },
    [pdf]
  )

  useEffect(() => {
    let cancelled = false
    let loadingTask: PDFDocumentLoadingTask | null = null
    let destroyed = false
    const url = URL.createObjectURL(blob)
    const destroy = () => {
      if (loadingTask && !destroyed) {
        destroyed = true
        void loadingTask.destroy()
      }
    }

    setPdf(null)
    setPageCount(0)
    setError(null)
    pages.current.clear()

    const load = async () => {
      const pdfjs = await import("pdfjs-dist")
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      loadingTask = pdfjs.getDocument({ url })
      const document = await loadingTask.promise
      if (cancelled) {
        destroy()
        return
      }

      // Une seule page à l'ouverture : le reste est chargé à la demande.
      const first = await document.getPage(1)
      const { width, height } = first.getViewport({ scale: 1 })
      if (cancelled) {
        destroy()
        return
      }
      pages.current.set(1, { number: 1, page: first, width, height })
      setPdf(document)
      setPageCount(document.numPages)
      setRatio(width / height)
    }

    void load().catch((err: unknown) => {
      if (!cancelled) setError(errorMessage(err, "Impossible d’ouvrir le PDF."))
    })

    return () => {
      cancelled = true
      destroy()
      URL.revokeObjectURL(url)
    }
  }, [blob])

  if (error) {
    return (
      <p
        role="alert"
        className="mx-auto max-w-sm p-6 text-center text-sm text-white/70"
      >
        {error}
      </p>
    )
  }

  if (!pdf) {
    return (
      <div
        role="status"
        className="flex min-h-[60dvh] items-center justify-center gap-3 text-sm text-white/70"
      >
        <HugeiconsIcon
          icon={LoaderCircleIcon}
          className="size-5 animate-spin"
          aria-hidden="true"
        />
        Préparation du PDF…
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 p-3 sm:p-6">
      {Array.from({ length: pageCount }, (_, index) => (
        <PdfPage
          key={index + 1}
          number={index + 1}
          ratio={ratio}
          renderZoom={renderZoom}
          getPageInfo={getPageInfo}
        />
      ))}
    </div>
  )
}
