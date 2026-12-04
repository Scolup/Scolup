import {
  Calendar02Icon,
  Comment03Icon,
  Home01Icon,
  File01Icon,
  Money01Icon,
  LibraryIcon,
  Mortarboard01Icon,
} from "@hugeicons/core-free-icons"

export const TABS = [
  { value: "home", path: "/", label: "Accueil", icon: Home01Icon },
  {
    value: "messages",
    path: "/messages",
    label: "Messages",
    icon: Comment03Icon,
  },
  { value: "agenda", path: "/agenda", label: "Agenda", icon: Calendar02Icon },
  { value: "homework", path: "/homework", label: "Devoirs", icon: LibraryIcon },
  { value: "grades", path: "/grades", label: "Notes", icon: Mortarboard01Icon },
]

export const FAMILY_TABS = [
  TABS[0],
  {
    value: "finances",
    path: "/finances",
    label: "Finances",
    icon: Money01Icon,
  },
  TABS[1],
  {
    value: "documents",
    path: "/documents",
    label: "Documents",
    icon: File01Icon,
  },
]

export const CHILD_TABS = TABS

export function tabForPath(pathname: string, tabs = TABS): string {
  return tabs.find((tab) => tab.path === pathname)?.value ?? "home"
}

export function pathForTab(value: string, tabs = TABS): string {
  return tabs.find((tab) => tab.value === value)?.path ?? "/"
}
