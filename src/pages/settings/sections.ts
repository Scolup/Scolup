import {
  Book02Icon,
  Database02Icon,
  Mortarboard01Icon,
  PaintBrush02Icon,
  Settings01Icon,
  UserCircleIcon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons"

export type SectionId =
  | "general"
  | "theme"
  | "subjects"
  | "grades"
  | "data"
  | "account"
  | "dev"

export type SectionIcon = typeof Settings01Icon

interface SectionDef {
  id: SectionId
  label: string
  icon: SectionIcon
}

const BASE_SECTIONS: SectionDef[] = [
  { id: "general", label: "Général", icon: Settings01Icon },
  { id: "theme", label: "Thème", icon: PaintBrush02Icon },
  { id: "subjects", label: "Matières", icon: Book02Icon },
  { id: "grades", label: "Notes", icon: Mortarboard01Icon },
  { id: "data", label: "Données", icon: Database02Icon },
  { id: "account", label: "Compte", icon: UserCircleIcon },
]

// Les outils de développement n'apparaissent jamais dans le build de prod.
export const SECTIONS: SectionDef[] = import.meta.env.DEV
  ? [...BASE_SECTIONS, { id: "dev", label: "Dev", icon: Wrench01Icon }]
  : BASE_SECTIONS

export function settingsPath(section: SectionId): string {
  return section === "general" ? "/settings" : `/settings/${section}`
}

export function isSectionId(value: string | undefined): value is SectionId {
  return SECTIONS.some((section) => section.id === value)
}
