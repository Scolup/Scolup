import { Tabs } from "@ark-ui/react/tabs"
import {
  Add01Icon,
  ArrowLeftIcon,
  Cancel01Icon,
  CapIcon,
  Home01Icon,
  MagicWand01Icon,
  PaletteIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  AnimatePresence,
  LayoutGroup,
  m,
  useIsPresent,
  useReducedMotion,
} from "motion/react"
import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react"
import { useNavigate, useSearchParams } from "react-router"
import { JoseChristmasHat } from "@/components/Jose"
import { useTheme } from "@/components/themeContext"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { BottomNavigation } from "@/components/ui/shark/bottom-navigation"
import { Spinner } from "@/components/ui/spinner"
import { track } from "@/features/quests/service"
import { JOSE_CHRISTMAS_HAT } from "@/features/shop/decoThemes"
import { inventoryUsageKey } from "@/features/shop/inventoryHistory"
import {
  FREE_ACCENT_COLORS,
  SHOP_ITEMS,
  shopItemIcon,
  type ThemeShopItem,
} from "@/features/shop/shopRules"
import { useShop } from "@/features/shop/useShop"
import { TabBar } from "@/layout/TabBar"
import { EASE_OUT, PAGE_SHIFT_PX } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { triggerHapticLight } from "@/services/haptics"

const INVENTORY_TABS = [
  { value: "home", label: "Accueil", icon: Home01Icon },
  { value: "colors", label: "Couleurs", icon: PaletteIcon },
  { value: "theme", label: "Thèmes", icon: MagicWand01Icon },
  { value: "accessories", label: "Accessoires de José", icon: CapIcon },
]

const CHRISTMAS_HAT = {
  kind: "accessory",
  value: JOSE_CHRISTMAS_HAT,
  label: "Bonnet de Noël de José",
  description: "Le bonnet rouge et blanc que José met pour fêter Noël.",
} as const

const ITEM_GRID = "grid grid-cols-4 gap-1.5 sm:gap-3"
const ITEM_LIST = "relative flex flex-col gap-3"
const SECTION_TITLE = "mb-3 text-xs font-semibold text-muted-foreground"
const RECENT_ITEM_LIMIT = 5
const CARD_TIMING = { duration: 0.24, ease: EASE_OUT }
const CARD_TRANSITION = { ...CARD_TIMING, layout: CARD_TIMING }
const CARD_STATES = {
  equipped: { opacity: [0.55, 1], x: [PAGE_SHIFT_PX, 0], y: [6, 0] },
  available: { opacity: [0.55, 1], x: [-PAGE_SHIFT_PX, 0], y: [6, 0] },
}

export function InventoryPage({ glass }: { glass: boolean }) {
  const navigate = useNavigate()
  const reducedMotion = useReducedMotion()
  const [params, setParams] = useSearchParams()
  const scrollRef = useRef<HTMLDivElement>(null)
  const { state: shop, ready } = useShop()
  const {
    accentColor,
    setAccentColor,
    decoTheme,
    setDecoTheme,
    joseAccessory,
    setJoseAccessory,
    inventoryHistory,
  } = useTheme()
  const owned = SHOP_ITEMS.filter((item) => shop.owned.includes(item.id))
  const primaryColors = FREE_ACCENT_COLORS.map((item) => ({
    ...item,
    kind: "color" as const,
  }))
  const ownedColors = owned
    .filter((item) => item.kind === "accent")
    .map((item) => ({ ...item, kind: "color" as const }))
  const themes = owned.filter((item) => item.kind === "theme")
  const ownsHat = shop.owned.includes(JOSE_CHRISTMAS_HAT)
  const items = [
    ...themes,
    ...primaryColors,
    ...ownedColors,
    ...(ownsHat ? [CHRISTMAS_HAT] : []),
  ]
  const equipped = {
    color: accentColor,
    theme: decoTheme,
    accessory: joseAccessory,
  }
  const setters = {
    color: setAccentColor,
    theme: setDecoTheme,
    accessory: setJoseAccessory,
  }
  const equippedItems = items.filter(
    (item) => equipped[item.kind] === item.value
  )
  const lastUsed = (item: InventoryEntry) =>
    inventoryHistory[inventoryUsageKey(item.kind, item.value)] ?? 0
  const recentItems = items
    .filter((item) => equipped[item.kind] !== item.value && lastUsed(item) > 0)
    .sort((a, b) => lastUsed(b) - lastUsed(a))
    .slice(0, RECENT_ITEM_LIMIT)

  const tabs = INVENTORY_TABS.filter(
    (tab) => tab.value !== "accessories" || ownsHat
  )
  const activeTab =
    tabs.find((tab) => tab.value === params.get("nav"))?.value ?? "home"
  const tabOrder = INVENTORY_TABS.findIndex((tab) => tab.value === activeTab)
  const [page, setPage] = useState({ order: tabOrder, shift: 0 })
  if (page.order !== tabOrder) {
    setPage({
      order: tabOrder,
      shift: tabOrder > page.order ? PAGE_SHIFT_PX : -PAGE_SHIFT_PX,
    })
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [activeTab])

  function renderItem(item: InventoryEntry, placement: ItemPlacement = "row") {
    const active = equipped[item.kind] === item.value
    const key = inventoryUsageKey(item.kind, item.value)
    const animatesBetweenSections =
      !reducedMotion &&
      activeTab === "home" &&
      (placement === "equipped" || placement === "recent")

    return (
      <InventoryItem
        key={key}
        item={item}
        active={active}
        tile={placement === "tile"}
        layoutId={animatesBetweenSections ? key : undefined}
        reducedMotion={!!reducedMotion}
        onAction={() => {
          triggerHapticLight()
          setters[item.kind](active ? "" : item.value)
          void track("setting-changed")
        }}
      >
        {item.kind === "theme" && <ThemeIcon theme={item} />}
        {item.kind === "accessory" && <HatIcon />}
      </InventoryItem>
    )
  }

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      layoutRoot
      className="fixed inset-0 z-30 bg-background"
    >
      <BottomNavigation
        value={activeTab}
        onValueChange={({ value }) => {
          triggerHapticLight()
          setParams((previous) => {
            const next = new URLSearchParams(previous)
            if (value === "home") next.delete("nav")
            else next.set("nav", value)
            return next
          })
        }}
        className="flex h-full flex-col [&_[data-slot=bottom-navigation-item-label]]:text-center [&_[data-slot=bottom-navigation-item-label]]:leading-tight [&_[data-slot=bottom-navigation-item-label]]:whitespace-normal [&_[data-slot=bottom-navigation-item]]:justify-start [&_[data-slot=bottom-navigation-list]]:items-stretch"
      >
        <header className="flex shrink-0 items-center gap-2 border-b border-border p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Retour"
            className="size-11 shrink-0"
            onClick={() => navigate("/")}
          >
            <HugeiconsIcon
              icon={ArrowLeftIcon}
              className="size-5"
              aria-hidden="true"
            />
          </Button>
          <h1 id="inventory-title" className="text-base font-semibold">
            Inventaire
          </h1>
        </header>

        <m.div
          layoutScroll
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto px-3 pt-5 pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom)+1.5rem)] sm:px-6"
        >
          {!ready && (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          )}

          <div
            className={page.shift ? "page-enter" : "contents"}
            style={{ "--page-dx": `${page.shift}px` } as CSSProperties}
          >
            <Tabs.Content value="home">
              {ready && (
                <LayoutGroup id="inventory-home">
                  <div className="flex flex-col gap-6 sm:gap-8">
                    <section aria-labelledby="inventory-equipped">
                      <h2 id="inventory-equipped" className={SECTION_TITLE}>
                        Équipé actuellement
                      </h2>
                      <div className={ITEM_LIST}>
                        <AnimatePresence initial={false} mode="popLayout">
                          {equippedItems.map((item) =>
                            renderItem(item, "equipped")
                          )}
                        </AnimatePresence>
                        {equippedItems.length === 0 && (
                          <p className="content-in text-sm text-muted-foreground">
                            Aucun objet équipé.
                          </p>
                        )}
                      </div>
                    </section>
                    <m.div
                      layout={reducedMotion ? false : "position"}
                      transition={CARD_TRANSITION}
                    >
                      <Separator />
                    </m.div>
                    <m.section
                      layout={reducedMotion ? false : "position"}
                      transition={CARD_TRANSITION}
                      aria-labelledby="inventory-recent"
                    >
                      <h2 id="inventory-recent" className={SECTION_TITLE}>
                        Récemment utilisé
                      </h2>
                      <div className={ITEM_LIST}>
                        <AnimatePresence initial={false} mode="popLayout">
                          {recentItems.map((item) =>
                            renderItem(item, "recent")
                          )}
                        </AnimatePresence>
                        {recentItems.length === 0 && (
                          <p className="content-in text-sm text-muted-foreground">
                            Aucun objet utilisé récemment.
                          </p>
                        )}
                      </div>
                    </m.section>
                  </div>
                </LayoutGroup>
              )}
            </Tabs.Content>

            <Tabs.Content value="colors">
              {ready && (
                <div className="flex flex-col gap-6 sm:gap-8">
                  <section aria-labelledby="inventory-primary-colors">
                    <h2 id="inventory-primary-colors" className={SECTION_TITLE}>
                      Couleurs primaires
                    </h2>
                    <div className={ITEM_GRID}>
                      {primaryColors.map((item) => renderItem(item, "tile"))}
                    </div>
                  </section>
                  <Separator />
                  <section aria-labelledby="inventory-owned-colors">
                    <h2 id="inventory-owned-colors" className={SECTION_TITLE}>
                      Couleurs débloquées
                    </h2>
                    {ownedColors.length > 0 ? (
                      <div className={ITEM_GRID}>
                        {ownedColors.map((item) => renderItem(item, "tile"))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Aucune couleur débloquée.
                      </p>
                    )}
                  </section>
                </div>
              )}
            </Tabs.Content>

            <Tabs.Content value="theme">
              {ready &&
                (themes.length > 0 ? (
                  <div className={ITEM_LIST}>
                    {themes.map((item) => renderItem(item))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Aucun thème débloqué.
                  </p>
                ))}
            </Tabs.Content>

            {ownsHat && (
              <Tabs.Content value="accessories">
                {ready && (
                  <div className={ITEM_LIST}>{renderItem(CHRISTMAS_HAT)}</div>
                )}
              </Tabs.Content>
            )}
          </div>
        </m.div>

        <TabBar
          active={activeTab}
          glass={glass}
          tabs={tabs}
          labelledBy="inventory-title"
          onRetap={() => scrollRef.current?.scrollTo({ top: 0 })}
        />
      </BottomNavigation>
    </m.div>
  )
}

type InventoryVisual = {
  label: string
  description: string
  color?: string
  image?: string
}

type InventoryEntry =
  | ThemeShopItem
  | (InventoryVisual & { kind: "color" | "accessory"; value: string })

type ItemPlacement = "tile" | "row" | "equipped" | "recent"

function InventoryItem({
  item,
  active,
  onAction,
  tile,
  layoutId,
  reducedMotion,
  children,
  ref,
}: {
  item: InventoryEntry
  active: boolean
  onAction: () => void
  tile: boolean
  layoutId?: string
  reducedMotion: boolean
  children?: ReactNode
  ref?: Ref<HTMLElement>
}) {
  const isPresent = useIsPresent()
  const locked = active && item.kind === "color"
  const label = locked ? "Équipé" : active ? "Enlever" : "Équiper"
  const icon = locked ? Tick02Icon : active ? Cancel01Icon : Add01Icon

  return (
    <m.article
      ref={ref}
      layoutId={layoutId}
      layout={layoutId ? "position" : false}
      variants={CARD_STATES}
      initial={layoutId ? { opacity: 0, x: PAGE_SHIFT_PX, y: 6 } : false}
      animate={
        layoutId || reducedMotion
          ? { opacity: 1, x: 0, y: 0 }
          : active
            ? "equipped"
            : "available"
      }
      exit={layoutId ? { opacity: 0, x: -PAGE_SHIFT_PX, y: -6 } : undefined}
      transition={CARD_TRANSITION}
      aria-hidden={!isPresent || undefined}
      inert={!isPresent}
      className={cn(
        "min-w-0 items-center rounded-2xl border border-border/70 bg-card",
        tile
          ? "flex flex-col gap-2 p-1.5 pt-3 text-center sm:p-3 sm:pt-4"
          : "grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-3 sm:p-4"
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full border border-border/70 bg-muted text-muted-foreground sm:size-14"
        style={{ backgroundColor: item.color, backgroundImage: item.image }}
      >
        {children}
      </span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <h3
          className={cn(
            "font-semibold",
            tile
              ? "text-[11px] leading-tight sm:text-sm"
              : "text-sm sm:text-base"
          )}
        >
          {item.label}
        </h3>
        <p
          className={cn(
            "mt-1 text-muted-foreground",
            tile
              ? "mx-auto max-w-[32ch] text-[10px] leading-snug sm:text-xs"
              : "text-xs sm:text-sm"
          )}
        >
          {item.description}
        </p>
      </div>
      <Button
        variant={locked ? "secondary" : active ? "destructive" : "default"}
        className={cn(
          "h-11 w-full",
          !tile && "col-span-full",
          tile && "rounded-xl px-0.5 text-[11px] sm:rounded-2xl sm:text-sm"
        )}
        aria-label={locked ? `${item.label} équipé` : `${label} ${item.label}`}
        disabled={locked}
        onClick={onAction}
      >
        <m.span
          key={label}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={CARD_TRANSITION}
          className={cn(
            "flex items-center gap-1.5",
            tile && "gap-0.5 sm:gap-1.5"
          )}
        >
          <HugeiconsIcon
            icon={icon}
            className={tile ? "size-3 sm:size-4" : undefined}
            aria-hidden="true"
          />
          {label}
        </m.span>
      </Button>
    </m.article>
  )
}

function ThemeIcon({ theme }: { theme: ThemeShopItem }) {
  const motif = shopItemIcon(theme)
  return (
    motif && (
      <HugeiconsIcon
        icon={motif.icon}
        color={motif.color}
        className="size-5 sm:size-7"
        aria-hidden="true"
      />
    )
  )
}

function HatIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="130 60 68 58"
      className="size-8 sm:size-10"
    >
      <JoseChristmasHat />
    </svg>
  )
}
