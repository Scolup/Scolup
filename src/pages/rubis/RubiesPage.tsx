import { type CSSProperties, useEffect, useRef, useState } from "react"
import { Tabs } from "@ark-ui/react/tabs"
import { m } from "motion/react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeftIcon,
  Key01Icon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { BottomNavigation } from "@/components/ui/shark/bottom-navigation"
import { AppToast } from "@/components/AppToast"
import { AnimatedNumber } from "@/components/AnimatedNumber"
import { EmptyState } from "@/components/EmptyState"
import { ShopView } from "@/pages/shop/ShopView"
import { AdventOpenedCount, AdventTab } from "@/pages/advent/AdventTab"
import { ChaletDialog } from "@/pages/advent/chalet/ChaletDialog"
import { ADVENT_TAB } from "@/features/advent/calendar"
import { TabBar } from "@/layout/TabBar"
import { EASE_OUT, PAGE_SHIFT_PX } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { IncomeRules } from "./components/IncomeRules"
import { PromoDrawer } from "./components/PromoDrawer"
import { QuestList } from "./components/QuestList"
import { RubisHero } from "./components/RubisHero"
import { useRubisNavigation } from "./hooks/useRubisNavigation"
import { useRubisPage } from "./hooks/useRubisPage"
import { getSyncStatus, onSyncStatus } from "@/services/cloudSync"

// The rubies hub: balance, claim, quests, shop and the advent calendar.
export function RubiesPage({ glass }: { glass: boolean }) {
  const page = useRubisPage()
  const { section, navigation, changeSection, offlineText } =
    useRubisNavigation()
  const order = navigation.findIndex((entry) => entry.value === section)
  const [motion, setMotion] = useState({ order, shift: 0 })
  if (order !== motion.order) {
    setMotion({
      order,
      shift: order > motion.order ? PAGE_SHIFT_PX : -PAGE_SHIFT_PX,
    })
  }
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasQuests = page.groups.length > 0 || page.achieved.length > 0
  const [offline, setOffline] = useState(() => getSyncStatus().offline)
  const [codeOpen, setCodeOpen] = useState(false)
  const [chaletOpen, setChaletOpen] = useState(false)
  const showAdvent = section === ADVENT_TAB && (!offline || import.meta.env.DEV)
  useEffect(() => onSyncStatus(() => setOffline(getSyncStatus().offline)), [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [section])

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      className="fixed inset-0 z-30 bg-background"
    >
      <BottomNavigation
        value={section}
        onValueChange={({ value }) => changeSection(value)}
        className={cn("flex h-full flex-col", showAdvent && "advent-screen")}
      >
        <header
          inert={chaletOpen}
          aria-hidden={chaletOpen || undefined}
          data-chalet-open={chaletOpen}
          className="shrink-0 border-b border-border transition-opacity duration-300 data-[chalet-open=true]:opacity-0 motion-reduce:transition-none"
        >
          <div className="flex items-center gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Retour"
              className="size-11 shrink-0"
              onClick={page.goBack}
            >
              <HugeiconsIcon icon={ArrowLeftIcon} className="size-5" />
            </Button>
            <h1
              id="rubis-title"
              className="truncate text-base font-semibold text-foreground"
            >
              Rubis
            </h1>
            {section !== "quests" && (
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {section === "boutique" && (
                  <Button
                    variant="outline"
                    aria-label="Le coffre de José"
                    className="h-11 shrink-0 gap-1.5 rounded-full px-3.5"
                    onClick={() => setCodeOpen(true)}
                  >
                    <HugeiconsIcon
                      icon={Key01Icon}
                      className="size-4"
                      aria-hidden="true"
                    />
                    Coffre
                  </Button>
                )}
                {section === ADVENT_TAB && <AdventOpenedCount />}
                <div className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium">
                  <img
                    src="/ruby.svg"
                    alt=""
                    aria-hidden="true"
                    className="size-4"
                  />
                  <AnimatedNumber
                    value={String(
                      Math.min(9_999_999, Math.max(0, Math.trunc(page.rubies)))
                    )}
                  />
                </div>
              </div>
            )}
          </div>
        </header>

        <div
          ref={scrollRef}
          inert={chaletOpen}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto",
            showAdvent
              ? "advent-backdrop"
              : "pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))]"
          )}
        >
          <div
            className={motion.shift ? "page-enter" : "contents"}
            style={{ "--page-dx": `${motion.shift}px` } as CSSProperties}
          >
            <Tabs.Content
              key={section}
              value={section}
              className={showAdvent ? "grid min-h-full" : undefined}
            >
              {offline && !showAdvent ? (
                <div className="flex min-h-[60vh] items-center justify-center px-4">
                  <EmptyState
                    media={
                      <HugeiconsIcon
                        icon={WifiDisconnected01Icon}
                        strokeWidth={2}
                        className="size-10 shrink-0 text-muted-foreground/50"
                        aria-hidden="true"
                      />
                    }
                    title={offlineText.title}
                    description={offlineText.description}
                    action={
                      <button
                        type="button"
                        className="mt-4 press text-sm font-medium text-primary underline-offset-4 hover:text-primary-text"
                        onClick={() =>
                          void window.dispatchEvent(new Event("online"))
                        }
                      >
                        Se reconnecter
                      </button>
                    }
                  />
                </div>
              ) : section === "quests" ? (
                <>
                  <RubisHero
                    rubies={page.rubies}
                    pending={page.pending}
                    weekRubies={page.weekRubies}
                    onClaim={() => void page.claim()}
                  />

                  <div className="flex flex-col gap-6 px-4 pb-10">
                    {hasQuests && (
                      <section
                        aria-labelledby="quests-heading"
                        className="flex flex-col gap-2"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <h2
                            id="quests-heading"
                            className="text-base font-semibold"
                          >
                            Quêtes
                          </h2>
                          {page.groups.length > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {page.groups.length} en cours
                            </span>
                          )}
                        </div>
                        <QuestList
                          groups={page.groups}
                          achieved={page.achieved}
                        />
                      </section>
                    )}

                    <IncomeRules hideGrades={page.hideGrades} />
                  </div>
                </>
              ) : section === "boutique" ? (
                <ShopView />
              ) : (
                <AdventTab
                  onSeeShop={() => changeSection("boutique")}
                  onAcceptInvitation={() => setChaletOpen(true)}
                />
              )}
            </Tabs.Content>
          </div>
        </div>

        <div
          inert={chaletOpen}
          aria-hidden={chaletOpen || undefined}
          data-chalet-open={chaletOpen}
          className={cn(
            "fixed inset-x-0 bottom-0 z-10 transition-opacity duration-300 data-[chalet-open=true]:opacity-0 motion-reduce:transition-none",
            showAdvent && "advent-navigation"
          )}
        >
          <TabBar
            active={section}
            glass={glass}
            tabs={navigation}
            labelledBy="rubis-title"
            onRetap={() => scrollRef.current?.scrollTo({ top: 0 })}
          />
        </div>
      </BottomNavigation>

      <ChaletDialog open={chaletOpen} onOpenChange={setChaletOpen} />

      <PromoDrawer
        open={codeOpen}
        onOpenChange={setCodeOpen}
        onSeeShop={() => {
          changeSection("boutique")
          setCodeOpen(false)
        }}
      />

      <AppToast
        message={page.notice?.text ?? null}
        tone={page.notice?.tone}
        onClose={page.dismissNotice}
      />
    </m.div>
  )
}
