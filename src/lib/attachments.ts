import {
  File01Icon,
  Pdf01Icon,
  Doc01Icon,
  SheetIcon,
  Zip01Icon,
  Image01Icon,
  Video01Icon,
  Music01Icon,
} from "@hugeicons/core-free-icons"

interface AttachmentKind {
  icon: typeof File01Icon
  tint: string
  label: string
}

export interface DownloadableFile {
  id: number | string
  name: string
  type: string
  size?: number
}

export type PreviewKind =
  | "image"
  | "pdf"
  | "docx"
  | "xlsx"
  | "pptx"
  | "video"
  | "audio"

const imageExtensions = new Set(["jpg", "jpeg", "png", "gif", "webp", "heic"])
const videoExtensions = new Set(["mp4", "m4v", "webm", "mov", "ogv"])
const audioExtensions = new Set([
  "mp3",
  "m4a",
  "aac",
  "wav",
  "ogg",
  "oga",
  "flac",
])

export function previewKind(name: string): PreviewKind | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? ""
  if (ext === "pdf") return "pdf"
  if (ext === "docx" || ext === "xlsx" || ext === "pptx") return ext
  if (imageExtensions.has(ext)) return "image"
  if (videoExtensions.has(ext)) return "video"
  if (audioExtensions.has(ext)) return "audio"
  return null
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
}

const attachmentKinds = {
  pdf: {
    icon: Pdf01Icon,
    tint: "bg-destructive/10 text-destructive",
    label: "PDF",
  },
  doc: { icon: Doc01Icon, tint: "bg-info/10 text-info", label: "Document" },
  xls: {
    icon: SheetIcon,
    tint: "bg-success/10 text-success",
    label: "Tableur",
  },
  zip: {
    icon: Zip01Icon,
    tint: "bg-warning/10 text-warning",
    label: "Archive",
  },
  img: {
    icon: Image01Icon,
    tint: "bg-primary/10 text-primary",
    label: "Image",
  },
  vid: {
    icon: Video01Icon,
    tint: "bg-warning/10 text-warning",
    label: "Vidéo",
  },
  audio: {
    icon: Music01Icon,
    tint: "bg-primary/10 text-primary",
    label: "Audio",
  },
} satisfies Record<string, AttachmentKind>

const attachmentExtensions: Record<string, keyof typeof attachmentKinds> = {
  pdf: "pdf",
  doc: "doc",
  docx: "doc",
  odt: "doc",
  xls: "xls",
  xlsx: "xls",
  csv: "xls",
  zip: "zip",
  rar: "zip",
  "7z": "zip",
  jpg: "img",
  jpeg: "img",
  png: "img",
  gif: "img",
  webp: "img",
  heic: "img",
  mp4: "vid",
  m4v: "vid",
  mov: "vid",
  webm: "vid",
  ogv: "vid",
  mp3: "audio",
  m4a: "audio",
  aac: "audio",
  wav: "audio",
  ogg: "audio",
  oga: "audio",
  flac: "audio",
}

const defaultAttachmentKind: AttachmentKind = {
  icon: File01Icon,
  tint: "bg-muted text-muted-foreground",
  label: "Fichier",
}

export function attachmentKind(name: string): AttachmentKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? ""
  const kind = attachmentExtensions[ext]
  return kind ? attachmentKinds[kind] : defaultAttachmentKind
}
