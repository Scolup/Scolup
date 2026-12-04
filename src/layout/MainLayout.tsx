import { Activity, Suspense, useCallback, useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router"
import { BottomNavigation } from "@/components/ui/shark/bottom-navigation"
import { Spinner } from "@/components/ui/spinner"
import { AppToast } from "@/components/AppToast"
import { RewardBurst } from "@/components/RewardBurst"
import { OfflineBanner } from "@/components/OfflineBanner"
import { ReauthSheet } from "@/components/ReauthSheet"
import {
  refreshVisibleResources,
  useForegroundRefresh,
} from "@/hooks/useForegroundRefresh"
import { renewTokenExpiredStore } from "@/services/apiErrorStore"
import { startCloudSync, useSyncStatus } from "@/services/cloudSync"
import { useSplashTask } from "@/services/splash"
import { subscribeQuestToast } from "@/features/quests/service"
import { toastText } from "@/features/quests/toast"
import { subscribeCelebrate } from "@/lib/celebrate"
import { cn } from "@/lib/utils"
import { useMessagesBadge } from "@/pages/messages/hooks/useMessagesBadge"
import { syncAppBadge } from "@/services/appBadge"
import { triggerHapticLight } from "@/services/haptics"
import { childView } from "@/features/family/childView"
import { reloadRubies } from "@/features/shop/rubies"
import { refreshQuests, track } from "@/features/quests/service"
import { ChildSelector } from "@/components/ChildSelector"
import { useFamilySpace } from "./useFamilySpace"
import { HomeRoute } from "./HomeRoute"
import {
  Absences,
  Agenda,
  ChildProgressPage,
  FamilyDocumentsPage,
  FamilyInfoPage,
  FinancesPage,
  Grades,
  Homework,
  Messages,
  pageLoaders,
  PostIts,
  RubiesPage,
} from "./lazyPages"
import { CHILD_TABS, FAMILY_TABS, TABS, pathForTab, tabForPath } from "./tabs"
import { TabBar } from "./TabBar"
import { useScrollMemory } from "./useScrollMemory"
import { useTabBarShortcut } from "./useTabBarShortcut"

// Les onglets, dans l'ordre de la barre. « /settings » et « / » sont tous les
// deux l'accueil. Chaque onglet visité reste monté dans une <Activity> : on
// retrouve l'écran tel qu'on l'a laissé (état, données, défilement), sans
// rechargement, et ses effets (rafraîchissements) sont suspendus tant qu'il
// est masqué.
const TAB_KEYS = [
  "",
  "finances",
  "messages",
  "documents",
  "agenda",
  "homework",
  "grades",
  "attendance",
]
const PAGE_SHIFT_PX = 12

const SETTINGS_PATH = /^\/settings(?:\/([^/]+))?\/?$/

const iphoneWebApp =
  /\biPhone\b/.test(navigator.userAgent) &&
  ((navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches)

// Écran affiché pour un chemin : l'accueil pour « / » et les réglages, sinon
// le premier segment (un onglet, ou un écran secondaire).
function pageKeyForPath(pathname: string): string {
  if (pathname === "/" || SETTINGS_PATH.test(pathname)) return ""
  return pathname.split("/")[1] ?? ""
}

function isTabKey(key: string): boolean {
  return TAB_KEYS.includes(key)
}

// Ordre d'affichage pour le sens de l'animation ; les écrans secondaires
// (plein écran, avec leur propre entrée) viennent après les onglets.
function pageOrder(key: string): number {
  const index = TAB_KEYS.indexOf(key)
  return index === -1 ? TAB_KEYS.length : index
}

function TabFallback() {
  return (
    <div className="flex w-full items-center justify-center py-16">
      <Spinner />
    </div>
  )
}

export function MainLayout({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const viewedChild = childView.use()
  const unreadMessages = useMessagesBadge(viewedChild)
  const tabBarHidden = useTabBarShortcut()
  const scrollRef = useScrollMemory(pathname)
  // Entrée de page : on arrive de la droite en avançant, de la gauche en
  // reculant. Rien ne joue au tout premier affichage (le splash couvre).
  const pageKey = pageKeyForPath(pathname)
  const [page, setPage] = useState({
    key: pageKey,
    order: pageOrder(pageKey),
    shift: 0,
    animate: false,
    visited: isTabKey(pageKey) ? [pageKey] : [],
  })
  if (page.key !== pageKey) {
    const order = pageOrder(pageKey)
    setPage({
      key: pageKey,
      order,
      shift: order > page.order ? PAGE_SHIFT_PX : -PAGE_SHIFT_PX,
      animate: isTabKey(pageKey),
      visited:
        isTabKey(pageKey) && !page.visited.includes(pageKey)
          ? [...page.visited, pageKey]
          : page.visited,
    })
  }
  const settingsMatch = SETTINGS_PATH.exec(pathname)
  const { loadingAccount, family, childId, selector } = useFamilySpace()
  const childSpace = family && viewedChild !== undefined
  const tabs = family ? (childSpace ? CHILD_TABS : FAMILY_TABS) : TABS
  const activeTab = tabForPath(pathname, tabs)
  const studentPage = (screen: React.ReactNode) => {
    if (!family) return screen
    if (!childSpace || childId === undefined) return <Navigate to="/" replace />
    return (
      <div key={childId} className="contents">
        {screen}
      </div>
    )
  }
  async function enterChildSpace(id: number) {
    if (!(await selector.onSelect(id))) return false
    childView.set(id)
    void track("family-child", String(id))
    navigate("/")
    return true
  }

  function enterFamilySpace() {
    childView.set(undefined)
    navigate("/")
  }
  const visitedKeys = new Set(page.visited)
  const tabElements: Record<string, React.ReactNode> = {
    "": (
      <HomeRoute
        settings={settingsMatch !== null}
        sectionId={settingsMatch?.[1]}
        key={viewedChild ?? "home"}
        family={family && !childSpace}
        viewingChild={childSpace}
      />
    ),
    messages: <Messages key={viewedChild ?? "mailbox"} childId={viewedChild} />,
    finances: family ? <FinancesPage /> : <Navigate to="/" replace />,
    documents: family ? <FamilyDocumentsPage /> : <Navigate to="/" replace />,
    agenda: studentPage(<Agenda />),
    homework: studentPage(<Homework />),
    grades: studentPage(<Grades />),
    attendance: studentPage(<Absences />),
  }
  const [questToast, setQuestToast] = useState<string | null>(null)
  // Each quest reward bumps this tick: the active deco theme celebrates it.
  const [rewardTick, setRewardTick] = useState(0)
  const [burstPlacement, setBurstPlacement] = useState<"bottom" | "top">(
    "bottom"
  )
  const syncStatus = useSyncStatus()
  // La feuille de reconnexion est sous le splash : ne pas le maintenir quand
  // Litedirecte attend de nouveaux identifiants.
  const renewExpired = renewTokenExpiredStore.use()
  useSplashTask(
    (loadingAccount || (!family && syncStatus.startup === "pending")) &&
      !renewExpired
  )

  useEffect(() => {
    return subscribeQuestToast((toast) => {
      setQuestToast(toastText(toast))
      setBurstPlacement("top")
      setRewardTick((tick) => tick + 1)
    })
  }, [])

  useEffect(
    () =>
      subscribeCelebrate(() => {
        setBurstPlacement("bottom")
        setRewardTick((tick) => tick + 1)
      }),
    []
  )

  // On précharge tous les écrans une seconde après le démarrage.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const load of Object.values(pageLoaders)) void load()
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [])

  // Les pages peuvent s'afficher dès le premier résultat de synchronisation.
  useEffect(() => {
    if (!loadingAccount) {
      void reloadRubies()
      refreshQuests()
      return startCloudSync()
    }
  }, [loadingAccount, family])

  useEffect(() => {
    syncAppBadge(unreadMessages)
  }, [unreadMessages])

  // Au retour au premier plan, useForegroundRefresh rafraîchit les données.
  // Un second appui sur l'onglet actif remonte en haut de page et rafraîchit
  // aussi, avec le même seuil de 60 s.
  useForegroundRefresh()
  const handleRetap = useCallback(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })
    refreshVisibleResources()
  }, [scrollRef])

  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col [--tabbar-height:3.5rem]",
        iphoneWebApp && "iphone-web-app",
        className
      )}
      {...props}
    >
      <BottomNavigation
        value={activeTab}
        onValueChange={(details) => {
          triggerHapticLight()
          navigate(pathForTab(details.value, tabs))
        }}
      >
        <OfflineBanner />
        <ReauthSheet />
        <RewardBurst tick={rewardTick} placement={burstPlacement} />
        <AppToast
          message={questToast}
          tone="success"
          placement="top"
          duration={3000}
          onClose={() => setQuestToast(null)}
        />

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))]"
        >
          {!loadingAccount &&
            TAB_KEYS.filter(
              (key) =>
                visitedKeys.has(key) &&
                (key === page.key ||
                  tabs.some(
                    (tab) => (tab.path === "/" ? "" : tab.value) === key
                  ))
            ).map((key) => (
              <Activity
                key={key}
                mode={key === page.key ? "visible" : "hidden"}
              >
                {/* Réaffiché, l'onglet rejoue son entrée : l'animation CSS
                  redémarre quand le wrapper repasse de display: none à
                  affiché. */}
                <div
                  className={page.animate ? "page-enter" : "contents"}
                  style={{ "--page-dx": `${page.shift}px` } as CSSProperties}
                >
                  <Suspense fallback={<TabFallback />}>
                    {tabElements[key]}
                  </Suspense>
                </div>
              </Activity>
            ))}
          {!loadingAccount && !isTabKey(page.key) && (
            <Suspense fallback={<TabFallback />}>
              <Routes>
                <Route
                  path="shop"
                  element={<Navigate to="/rubis?tab=boutique" replace />}
                />
                <Route
                  path="rubis"
                  element={
                    viewedChild === undefined ? (
                      <RubiesPage />
                    ) : (
                      <ChildProgressPage />
                    )
                  }
                />
                <Route
                  path="absences"
                  element={<Navigate to="/attendance" replace />}
                />
                <Route
                  path="vos-informations"
                  element={
                    family ? <FamilyInfoPage /> : <Navigate to="/" replace />
                  }
                />
                <Route path="post-its" element={<PostIts />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          )}
        </div>

        <TabBar
          switcher={
            family && !loadingAccount ? (
              <ChildSelector
                {...selector}
                inChildSpace={childSpace}
                onFamily={enterFamilySpace}
                onSelect={enterChildSpace}
              />
            ) : undefined
          }
          tabs={tabs}
          hidden={tabBarHidden}
          unread={unreadMessages}
          active={activeTab}
          onRetap={handleRetap}
          glass={iphoneWebApp}
        />
      </BottomNavigation>
    </div>
  )
}
