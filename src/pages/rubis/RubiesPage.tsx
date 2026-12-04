import { useEffect, useRef, useState } from "react"
import { m } from "motion/react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeftIcon,
  Key01Icon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { AppToast } from "@/components/AppToast"
import { AnimatedNumber } from "@/components/AnimatedNumber"
import { EmptyState } from "@/components/EmptyState"
import { ShopView } from "@/pages/shop/ShopView"
import { AdventOpenedCount, AdventTab } from "@/pages/advent/AdventTab"
import { ChaletDialog } from "@/pages/advent/chalet/ChaletDialog"
import { ADVENT_TAB } from "@/features/advent/calendar"
import { ld } from "@/services/litedirecte"
import { IncomeRules } from "./components/IncomeRules"
import { PromoDrawer } from "./components/PromoDrawer"
import { QuestList } from "./components/QuestList"
import { RubisHero } from "./components/RubisHero"
import { RubisTabs } from "./components/RubisTabs"
import { useRubisPage } from "./hooks/useRubisPage"
import { useRubisTabs } from "./hooks/useRubisTabs"
import { getSyncStatus, onSyncStatus } from "@/services/cloudSync"

// The rubies hub: balance, claim, quests, shop and the advent calendar.
export function RubiesPage() {
  const page = useRubisPage()
  const { tab, tabs, changeTab, offlineText, showTools } = useRubisTabs()
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasQuests = page.groups.length > 0 || page.achieved.length > 0
  const [offline, setOffline] = useState(() => getSyncStatus().offline)
  const [codeOpen, setCodeOpen] = useState(false)
  const [chaletOpen, setChaletOpen] = useState(false)
  useEffect(() => onSyncStatus(() => setOffline(getSyncStatus().offline)), [])

  // All tabs share the scroll container: a switch always starts back at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [tab])

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18, ease: [0.25, 0.1, 0.15, 1] }}
      className="fixed inset-0 z-30 flex flex-col bg-background"
    >
      <header
        inert={chaletOpen}
        aria-hidden={chaletOpen || undefined}
        data-chalet-open={chaletOpen}
        className="shrink-0 border-b border-border transition-opacity duration-300 data-[chalet-open=true]:opacity-0 motion-reduce:transition-none"
      >
        <div className="flex items-center gap-2 px-4 pt-4 pb-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Retour"
            className="size-11 shrink-0"
            onClick={page.goBack}
          >
            <HugeiconsIcon icon={ArrowLeftIcon} className="size-5" />
          </Button>
          <h1 className="truncate text-base font-semibold text-foreground">
            Rubis
          </h1>
          {showTools && (
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {tab === "shop" && (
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
              {tab === ADVENT_TAB && <AdventOpenedCount />}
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

        <div className="px-4 pb-3">
          <RubisTabs
            value={tab}
            onChange={changeTab}
            tabs={tabs}
            className="w-full sm:max-w-sm"
            buttonClassName="flex-1 sm:py-2 sm:text-sm"
          />
        </div>
      </header>

      <div
        ref={scrollRef}
        inert={chaletOpen}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {offline ? (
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
                  onClick={() => void window.dispatchEvent(new Event("online"))}
                >
                  Se reconnecter
                </button>
              }
            />
          </div>
        ) : tab === "quests" ? (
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
                    <h2 id="quests-heading" className="text-base font-semibold">
                      Quêtes
                    </h2>
                    {page.groups.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {page.groups.length} en cours
                      </span>
                    )}
                  </div>
                  <QuestList groups={page.groups} achieved={page.achieved} />
                </section>
              )}

              {!ld.auth.isFamilyAccount() && (
                <IncomeRules hideGrades={page.hideGrades} />
              )}
            </div>
          </>
        ) : tab === "shop" ? (
          <ShopView />
        ) : (
          <AdventTab
            onSeeShop={() => changeTab("shop")}
            onAcceptInvitation={() => setChaletOpen(true)}
          />
        )}
      </div>

      <ChaletDialog open={chaletOpen} onOpenChange={setChaletOpen} />

      <PromoDrawer
        open={codeOpen}
        onOpenChange={setCodeOpen}
        onSeeShop={() => {
          changeTab("shop")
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
