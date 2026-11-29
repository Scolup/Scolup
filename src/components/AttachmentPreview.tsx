import { useEffect, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  Cancel01Icon,
  Download01Icon,
  LoaderCircleIcon,
  MinusSignIcon,
} from "@hugeicons/core-free-icons"
import {
  TransformComponent,
  TransformWrapper,
  useControls,
  useTransformComponent,
} from "react-zoom-pan-pinch"
import { Button } from "./ui/button"
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog"
import { InlineError } from "./InlineError"
import { MediaPreview } from "./MediaPreview"
import { OfficeViewer } from "./OfficeViewer"
import { PdfViewer } from "./PdfViewer"
import { previewKind, type DownloadableFile } from "@/lib/attachments"

export interface AttachmentPreviewState {
  doc: DownloadableFile
  blob: Blob
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3
const ZOOM_STEP = 0.25

function Status({ label }: { label: string }) {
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
      {label}
    </div>
  )
}

function PreviewMessage({
  title,
  message,
  onClose,
}: {
  title: string
  message: string
  onClose: () => void
}) {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center p-4">
      <InlineError
        className="max-w-sm"
        title={title}
        message={message}
        onRetry={onClose}
        actionLabel="Fermer"
      />
    </div>
  )
}

function ImagePreview({
  blob,
  alt,
  onClose,
}: {
  blob: Blob
  alt: string
  onClose: () => void
}) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [ratio, setRatio] = useState<number | null>(null)

  useEffect(() => {
    setSrc(null)
    setFailed(false)
    setRatio(null)
    const url = URL.createObjectURL(blob)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])

  if (failed) {
    return (
      <PreviewMessage
        title="Image indisponible"
        message="Ce format ne s’affiche pas ici. Télécharge le fichier pour l’ouvrir."
        onClose={onClose}
      />
    )
  }
  if (!src) return <Status label="Préparation de l’image…" />

  return (
    <img
      src={src}
      alt={alt}
      onLoad={(event) => {
        const image = event.currentTarget
        // Même règle que les PDF : le bord long occupe la largeur.
        setRatio(
          image.naturalHeight > image.naturalWidth
            ? image.naturalWidth / image.naturalHeight
            : 1
        )
      }}
      onError={() => setFailed(true)}
      style={{
        width: `${(ratio ?? 1) * 100}%`,
        visibility: ratio === null ? "hidden" : "visible",
      }}
      className="mx-auto h-auto rounded-sm object-contain"
    />
  )
}

function ZoomControls() {
  const { zoomIn, zoomOut } = useControls()
  const scale = useTransformComponent(({ state }) => state.scale)

  return (
    <div className="absolute bottom-0 left-1/2 z-10 -translate-x-1/2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <div className="flex items-center gap-1 rounded-full bg-black/60 p-1 text-white backdrop-blur-sm">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Réduire"
          disabled={scale <= MIN_ZOOM}
          onClick={() => void zoomOut(ZOOM_STEP, 150)}
          className="size-11 rounded-full text-white hover:bg-white/15 hover:text-white"
        >
          <HugeiconsIcon icon={MinusSignIcon} className="size-5" />
        </Button>
        <span className="w-12 text-center text-xs text-white/80 tabular-nums">
          {Math.round(scale * 100)} %
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Agrandir"
          disabled={scale >= MAX_ZOOM}
          onClick={() => void zoomIn(ZOOM_STEP, 150)}
          className="size-11 rounded-full text-white hover:bg-white/15 hover:text-white"
        >
          <HugeiconsIcon icon={Add01Icon} className="size-5" />
        </Button>
      </div>
    </div>
  )
}

function ZoomablePreview({
  preview,
  onClose,
}: {
  preview: AttachmentPreviewState
  onClose: () => void
}) {
  const kind = previewKind(preview.doc.name)
  const zoomRef = useRef(1)
  // Le PDF n'est redessiné qu'au zoom « posé », pas à chaque image du geste.
  const [renderZoom, setRenderZoom] = useState(1)

  // Les visionneurs Office gèrent eux-mêmes le défilement et le zoom : les
  // envelopper dans TransformWrapper casserait le geste à deux doigts.
  if (kind === "docx" || kind === "xlsx" || kind === "pptx") {
    return <OfficeViewer blob={preview.blob} format={kind} />
  }

  // Le lecteur natif a déjà ses contrôles tactiles : pas de zoom/pan par-dessus.
  if (kind === "video" || kind === "audio") {
    return (
      <MediaPreview
        blob={preview.blob}
        kind={kind}
        name={preview.doc.name}
        onClose={onClose}
      />
    )
  }

  return (
    <TransformWrapper
      initialScale={1}
      minScale={MIN_ZOOM}
      maxScale={MAX_ZOOM}
      initialPositionX="center"
      initialPositionY="top"
      wheel={{ wheelDisabled: true }}
      trackPadPanning={{ disabled: false }}
      onTransform={(_, state) => {
        zoomRef.current = state.scale
      }}
      onZoomStop={() => setRenderZoom(zoomRef.current)}
    >
      <TransformComponent
        wrapperClass="cursor-grab touch-none active:cursor-grabbing"
        wrapperStyle={{
          position: "absolute",
          inset: 0,
          width: "100dvw",
          height: "100dvh",
        }}
        contentStyle={{
          display: "block",
          boxSizing: "border-box",
          width: "100dvw",
          padding:
            "calc(env(safe-area-inset-top) + 4rem) 0.75rem calc(env(safe-area-inset-bottom) + 5rem)",
        }}
      >
        {kind === "image" ? (
          <ImagePreview
            blob={preview.blob}
            alt={preview.doc.name}
            onClose={onClose}
          />
        ) : (
          <PdfViewer blob={preview.blob} renderZoom={renderZoom} />
        )}
      </TransformComponent>
      <ZoomControls />
    </TransformWrapper>
  )
}

export function AttachmentPreview({
  preview,
  onClose,
  onDownload,
}: {
  preview: AttachmentPreviewState | null
  onClose: () => void
  onDownload: (doc: DownloadableFile, blob: Blob) => void
}) {
  return (
    <Dialog
      open={preview !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 block h-dvh w-dvw max-w-none translate-x-0 translate-y-0 gap-0 rounded-none bg-neutral-950 p-0 shadow-none ring-0 select-none sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100"
      >
        {preview && (
          <>
            <DialogTitle className="sr-only">
              Aperçu de {preview.doc.name}
            </DialogTitle>
            <div className="absolute top-0 right-0 z-10 flex gap-1 p-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Télécharger ${preview.doc.name}`}
                onClick={() => onDownload(preview.doc, preview.blob)}
                className="size-11 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 hover:text-white"
              >
                <HugeiconsIcon icon={Download01Icon} className="size-5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Fermer l’aperçu"
                onClick={onClose}
                className="size-11 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 hover:text-white"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-5" />
              </Button>
            </div>
            <ZoomablePreview
              key={`${preview.doc.name}-${preview.blob.size}`}
              preview={preview}
              onClose={onClose}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
