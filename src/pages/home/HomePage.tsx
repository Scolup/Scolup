import {
  Chair02Icon,
  UserIcon,
  StickyNote02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useChildSnapshot } from "@/features/family/childSnapshot"
import { useHomePage } from "./hooks/useHomePage"
import { RecentDocuments, RecentExpenses } from "@/pages/family/FamilyWidgets"
import { AccountMenu } from "./components/AccountMenu"
import { GradesWidget } from "./components/GradesWidget"
import { HomeworkWidget } from "./components/HomeworkWidget"
import { MessagesWidget } from "./components/MessagesWidget"
import { NextCoursesWidget } from "./components/NextCoursesWidget"
import { NextQuestsCard } from "./components/NextQuestsCard"
import { AppToast } from "@/components/AppToast"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { useSplashTask } from "@/services/splash"
import { useRubies } from "@/features/shop/useRubies"
import { useNavigate } from "react-router"
import { triggerHapticLight } from "@/services/haptics"
import { useEffect } from "react"
import { track } from "@/features/quests/service"
import { toDayKey } from "@/lib/dates"
import { AnimatedNumber } from "@/components/AnimatedNumber"
import { DecoMotif } from "@/components/DecoOrnament"
import { nextQuests } from "@/features/quests/highlight"
import { initialsFromName } from "@/lib/utils"
import { clampRubies } from "@/features/shop/wallet"
// ADVENT: the only imports of the calendar on this page.
import {
  ADVENT_SHORTCUT_PATH,
  useAdventShortcut,
} from "@/features/advent/useAdventShortcut"
import { AdventDoorBadge } from "@/pages/advent/components/AdventDoorBadge"

const SCHOOL_LINKS = [
  { icon: Chair02Icon, label: "Assiduité", path: "/attendance" },
  { icon: StickyNote02Icon, label: "Post-its", path: "/post-its" },
] as const

const FAMILY_LINKS = [
  SCHOOL_LINKS[1],
  { icon: UserIcon, label: "Vos informations", path: "/vos-informations" },
] as const

export function HomePage({
  family,
  viewingChild,
}: {
  family?: boolean
  viewingChild?: boolean
}) {
  const page = useHomePage()
  const localRubies = useRubies()
  const child = useChildSnapshot()
  const rubies = viewingChild ? child.data?.rubies : clampRubies(localRubies)
  // ADVENT: badge and destination on the ruby pill; drop with the season.
  const adventShortcut = useAdventShortcut()
  const shortcut = viewingChild ? null : adventShortcut
  const navigate = useNavigate()

  useEffect(() => {
    // The day is the key: "Assidu" counts different days, not openings.
    void track("app-open", toDayKey(new Date()))
  }, [])

  useSplashTask(page.loading)

  const isMedium = useMediaQuery("(min-width: 640px)")
  const isWide = useMediaQuery("(min-width: 1280px)")
  const columnCount = isWide ? 3 : isMedium ? 2 : 1
  const links = family ? FAMILY_LINKS : SCHOOL_LINKS
  const widgets = [
    <HomeworkWidget key="homework" />,
    <NextCoursesWidget key="courses" />,
    <GradesWidget key="grades" />,
    <MessagesWidget key="messages" />,
  ]
  const widgetColumns = Array.from({ length: columnCount }, (_, column) =>
    widgets.filter((_, index) => index % columnCount === column)
  )

  return (
    <div className="relative isolate flex flex-col gap-4 px-4 pt-4 pb-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70vh] overflow-hidden bg-gradient-to-b from-primary/30 via-primary/10 to-transparent"
      >
        <DecoMotif />
      </div>

      <AppToast message={page.actionError} onClose={page.dismissActionError} />

      <div className="relative flex items-center justify-between">
        <AccountMenu
          displayName={
            viewingChild && child.name ? child.name : page.displayName
          }
          initials={
            viewingChild && child.name
              ? initialsFromName(child.name)
              : page.initials
          }
          loggingOut={page.loggingOut}
          confirmOpen={page.confirmOpen}
          aboutOpen={page.aboutOpen}
          onSettings={page.openSettings}
          onAskLogout={page.askLogout}
          onAskAbout={page.askAbout}
          onLogout={page.logout}
          onConfirmOpenChange={page.setConfirmOpen}
          onAboutOpenChange={page.setAboutOpen}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHapticLight()
              navigate(shortcut ? ADVENT_SHORTCUT_PATH : "/rubis")
            }}
            aria-label={`Rubis : ${rubies} — ${
              shortcut
                ? `José t’attend, la case du ${shortcut.day} est à ouvrir`
                : "boutique et quêtes"
            }`}
            className="flex h-11 press items-center gap-1.5 rounded-full border border-border/70 bg-card/80 px-3 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <img src="/ruby.svg" alt="" aria-hidden="true" className="size-5" />
            <span className="text-sm font-medium text-card-foreground">
              <AnimatedNumber
                value={rubies === undefined ? "—" : String(rubies)}
              />
            </span>
            {shortcut && <AdventDoorBadge />}
          </button>
        </div>
      </div>

      <NextQuestsCard
        childQuests={
          viewingChild ? nextQuests(child.data?.quests ?? []) : undefined
        }
      />

      <nav
        aria-label="Vie scolaire"
        className={family ? "grid grid-cols-2 gap-2" : "flex gap-2"}
      >
        {links.map((link) => (
          <button
            key={link.path}
            type="button"
            onClick={() => page.openPage(link.path)}
            className="flex min-h-14 flex-1 press items-center gap-3 rounded-full border border-border/70 bg-card px-4 py-3 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary-text">
              <HugeiconsIcon
                icon={link.icon}
                strokeWidth={1.5}
                className="size-5"
                aria-hidden="true"
              />
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-card-foreground">
              {link.label}
            </span>
          </button>
        ))}
      </nav>

      {/* Colonnes explicites (répartition à tour de rôle) plutôt que CSS
          `columns` : quand un widget passe du squelette au contenu, les autres
          ne sont plus rééquilibrés ni déplacés. */}
      {family ? (
        <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
          <div className="mb-4 break-inside-avoid">
            <MessagesWidget recent />
          </div>
          <div className="mb-4 break-inside-avoid">
            <RecentDocuments />
          </div>
          <div className="mb-4 break-inside-avoid">
            <RecentExpenses />
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4">
          {widgetColumns.map((column, index) => (
            <div key={index} className="flex min-w-0 flex-1 flex-col gap-4">
              {column}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
