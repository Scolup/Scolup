// Pure shop logic: catalog, purchases, weekly recap. No React, no IndexedDB.
//
// ADD AN ITEM -> add one object to SHOP_ITEMS. (A new `kind` also needs a
//                place that applies it, like the accent picker does.)

import { GiftIcon } from "@hugeicons/core-free-icons"
import {
  type DecoThemeId,
  DECO_THEMES,
  isDecoThemeId,
  NEW_YEAR_THEME,
  NEW_YEAR_THEME_ITEM,
} from "./decoThemes"

// Base shape of a catalog entry; every `kind` extends it.
interface BaseShopItem {
  id: string // never change an id once shipped: purchases are stored by id
  label: string
  description: string // shown in the item dialog
  price: number
  originalPrice?: number // set when the item is on sale
  color: string // hex shown in the shop and in the picker
  foreground: string // text color readable on top of `color`
  image?: string // css gradient painted over `color` (shop bubble + primary surfaces)
  collection?: string // limited editions, grouped in their own section (see shopLayout)
  icon?: typeof GiftIcon // shop logo, when the item deserves its own visual
  startsAt?: Date // when the item becomes available (local time)
  endsAt?: Date // when the item disappears (local time)
  secret?: boolean // unlocked by a code, never sold in the shop
}

export interface AccentShopItem extends BaseShopItem {
  kind: "accent"
  value: string // accent key stored in the "accent-color" setting
}

export interface ThemeShopItem extends BaseShopItem {
  kind: "theme"
  value: DecoThemeId // deco theme id stored in the "deco-theme" setting
}

export type ShopItem = AccentShopItem | ThemeShopItem

export const FREE_ACCENT_COLORS = [
  {
    value: "yellow",
    label: "Jaune",
    description: "Un jaune doré.",
    color: "#e5af4b",
    foreground: "#1a1a1a",
  },
  {
    value: "red",
    label: "Rouge",
    description: "Un rouge framboise.",
    color: "#dd0046",
    foreground: "#ffffff",
  },
  {
    value: "green",
    label: "Vert",
    description: "Un vert feuille.",
    color: "#25b256",
    foreground: "#ffffff",
  },
  {
    value: "blue",
    label: "Bleu",
    description: "Un bleu ciel.",
    color: "#48B7E8",
    foreground: "#1a1a1a",
  },
] as const

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: NEW_YEAR_THEME_ITEM,
    kind: "theme",
    label: DECO_THEMES[NEW_YEAR_THEME].label,
    description:
      "Une pluie de confettis lilas, pêche et dorés pour fêter la nouvelle année.",
    price: 0,
    value: NEW_YEAR_THEME,
    color: DECO_THEMES[NEW_YEAR_THEME].accent,
    foreground: "#422f20",
    secret: true,
  },
  // ---- Avant-première Noël (du 12 nov au 26 déc 2026) ---------------------
  {
    id: "accent-sapin",
    kind: "accent",
    label: "Sapin",
    description: "Le vert des sapins que la première neige recouvre.",
    price: 200,
    value: "sapin",
    color: "#166534",
    foreground: "#ffffff",
    collection: "noel",
    startsAt: new Date("2026-11-12T09:00:00"),
    endsAt: new Date("2026-12-26T00:00:00"),
  },
  {
    id: "accent-neige",
    kind: "accent",
    label: "Blanc neige",
    description: "Un blanc de première neige, encore intact.",
    price: 200,
    value: "neige",
    color: "#f1f5f9",
    foreground: "#1a1a1a",
    collection: "noel",
    startsAt: new Date("2026-11-12T09:00:00"),
    endsAt: new Date("2026-12-26T00:00:00"),
  },
  {
    id: "theme-noel",
    kind: "theme",
    label: "Thème Noël",
    description:
      "La neige tombe sur tous les écrans, cadeaux et étoiles tapissent l'app et un grand cadeau signe ton accueil. Toute l'app passe en mode décembre.",
    price: 600,
    value: "noel",
    color: "#ef4444",
    foreground: "#ffffff",
    image:
      "radial-gradient(120% 120% at 50% 20%, #ef4444 0%, #fca5a5 55%, #e0f2fe 100%)",
    collection: "noel",
    startsAt: new Date("2026-11-12T09:00:00"),
    endsAt: new Date("2026-12-26T00:00:00"),
  },
  {
    id: "accent-pain-epice",
    kind: "accent",
    label: "Pain d'épice",
    description: "Le brun doré des goûters de décembre.",
    price: 250,
    value: "pain-epice",
    color: "#a0522d",
    foreground: "#ffffff",
    collection: "noel",
    startsAt: new Date("2026-11-12T09:00:00"),
    endsAt: new Date("2026-12-26T00:00:00"),
  },
  // ---- Exclusivité Halloween (du 19 oct au 10 nov 2026) --------
  {
    id: "accent-orange",
    kind: "accent",
    label: "Citrouille",
    description:
      "L'orange brûlé des nuits d'Halloween : potirons, bonbons, devoirs finis.",
    price: 250,
    value: "orange",
    color: "#c2410c",
    foreground: "#ffffff",
    collection: "halloween",
    startsAt: new Date("2026-10-19T00:00:00"),
    endsAt: new Date("2026-11-10T00:00:00"),
  },
  {
    id: "accent-sorciere",
    kind: "accent",
    label: "Violet lugubre",
    description: "Le violet de minuit, allumé à la dernière lampe.",
    price: 200,
    value: "sorciere",
    color: "#4c1d95",
    foreground: "#ffffff",
    collection: "halloween",
    startsAt: new Date("2026-10-19T00:00:00"),
    endsAt: new Date("2026-11-10T00:00:00"),
  },
  {
    id: "theme-halloween2026",
    kind: "theme",
    label: "Halloween",
    description:
      "Un fond de nuit d'Halloween habille toute l'app et une grande citrouille signe ton accueil. L'app sent la nuit d'Halloween.",
    price: 500,
    value: "halloween2026",
    color: "#c2410c",
    foreground: "#ffffff",
    image:
      "radial-gradient(120% 120% at 50% 20%, #c2410c 0%, #f97316 55%, #4c1d95 100%)",
    collection: "halloween",
    startsAt: new Date("2026-10-19T00:00:00"),
    endsAt: new Date("2026-11-10T00:00:00"),
  },
  // ---- Couleurs permanentes ---------------------------------------------
  {
    id: "accent-violet",
    kind: "accent",
    label: "Violet",
    description: "Le violet des grandes idées.",
    price: 200,
    value: "violet",
    color: "#8b5cf6",
    foreground: "#ffffff",
  },
  {
    id: "accent-teal",
    kind: "accent",
    label: "Turquoise",
    description: "L'eau claire des vacances d'été.",
    price: 250,
    value: "teal",
    color: "#0d9488",
    foreground: "#1a1a1a",
  },
  {
    id: "accent-cobalt",
    kind: "accent",
    label: "Cobalt",
    description: "Un bleu franc, taillé pour viser haut.",
    price: 250,
    originalPrice: 300,
    value: "cobalt",
    color: "#1d4ed8",
    foreground: "#ffffff",
  },
  {
    id: "accent-pink",
    kind: "accent",
    label: "Rose",
    description: "Une couleur qui ne passe jamais inaperçue.",
    price: 200,
    value: "pink",
    color: "#db2777",
    foreground: "#ffffff",
  },
  {
    id: "accent-aurore",
    kind: "accent",
    label: "Aurore",
    description: "Un cyan électrique, comme une aurore boréale.",
    price: 200,
    value: "aurore",
    color: "#22d3ee",
    foreground: "#1a1a1a",
  },
  {
    id: "accent-or",
    kind: "accent",
    label: "Or",
    description: "La couleur des records battus.",
    price: 300,
    originalPrice: 350,
    value: "or",
    color: "#ca8a04",
    foreground: "#1a1a1a",
  },
  {
    id: "accent-menthe",
    kind: "accent",
    label: "Menthe",
    description: "Le vert frais de la rentrée, encore tout neuf.",
    price: 200,
    value: "menthe",
    color: "#34d399",
    foreground: "#1a1a1a",
  },
  {
    id: "accent-orange-clair",
    kind: "accent",
    label: "Orange",
    description: "L'orange des boîtes de crayons, bien vif.",
    price: 200,
    value: "orange-clair",
    color: "#fb923c",
    foreground: "#1a1a1a",
  },
  {
    id: "accent-bordeaux",
    kind: "accent",
    label: "Bordeaux",
    description:
      "Le rouge le plus foncé de la boutique : profond, sérieux, chic.",
    price: 200,
    value: "bordeaux",
    color: "#641220",
    foreground: "#ffffff",
  },
  // ---- Thèmes : une ambiance pour toute l'app ---------------------------
  {
    id: "theme-ecole",
    kind: "theme",
    label: "Thème École",
    description:
      "Un fond de salle de classe habille toute l'app et une grande toque signe ton accueil. L'app prend des airs de salle de classe.",
    price: 400,
    value: "school",
    color: "#4f46e5",
    foreground: "#ffffff",
    image:
      "radial-gradient(120% 120% at 50% 20%, #4f46e5 0%, #818cf8 55%, #fde68a 100%)",
  },
  {
    id: "accent-jose",
    kind: "accent",
    label: "Rouge José",
    description:
      "Le rouge rubis de José. Il ne s'achète pas : il se souffle à José.",
    price: 0,
    value: "jose",
    color: "#e11d48",
    foreground: "#ffffff",
    secret: true,
  },
  {
    id: "theme-evomoyenne",
    kind: "theme",
    label: "Thème Evomoyenne",
    description:
      "Un thème secret aux couleurs d'Evomoyenne, signé du logo Scolup. Il ne s'achète pas : il se souffle à José.",
    price: 0,
    value: "evomoyenne",
    color: "#0284c7",
    foreground: "#ffffff",
    image:
      "radial-gradient(120% 120% at 50% 20%, #0284c7 0%, #38bdf8 55%, #e0f2fe 100%)",
    secret: true,
  },
]

// ---- Flash sale ----------------------------------------------------------
// Half price on every permanent color, from 27 November through 1 December
// 2026 included (local time). Collection items keep their own price.
const FLASH_SALE_START = new Date("2026-11-27T00:00:00")
const FLASH_SALE_END = new Date("2026-12-02T00:00:00")

// The item as the shop must show and sell it right now: during the flash sale
// a permanent color comes half price, its normal price crossed out.
export function withSale(item: ShopItem, now: Date): ShopItem {
  const onSale =
    item.kind === "accent" &&
    !item.collection &&
    now >= FLASH_SALE_START &&
    now < FLASH_SALE_END
  if (!onSale) return item
  return {
    ...item,
    price: Math.round(item.price / 2),
    originalPrice: item.price,
  }
}

// The shop-bubble logo: an explicit icon when the item carries one, else the
// theme's motif, and nothing for plain colors.
export function shopItemIcon(
  item: ShopItem
): { icon: typeof GiftIcon; color: string } | null {
  if (item.icon) return { icon: item.icon, color: item.foreground }
  if (item.kind === "theme" && isDecoThemeId(item.value)) {
    return {
      icon: DECO_THEMES[item.value].motif,
      color: item.foreground,
    }
  }
  return null
}

// ---- Purchase ------------------------------------------------------------

export type PurchaseStatus = "ok" | "owned" | "poor"

export function purchase(
  item: ShopItem,
  balance: number,
  owned: string[]
): { status: PurchaseStatus; balance: number; owned: string[] } {
  const ownedSet = new Set(owned)
  if (ownedSet.has(item.id)) return { status: "owned", balance, owned }
  if (balance < item.price) return { status: "poor", balance, owned }
  return {
    status: "ok",
    balance: balance - item.price,
    owned: [...owned, item.id],
  }
}

// Owned flag of a catalog entry: a color or a theme by its id.
export function itemOwned(item: ShopItem, owned: string[]): boolean {
  return owned.includes(item.id)
}

// Active flag: a color when selected as accent, a theme when it decorates.
export function itemActive(
  item: ShopItem,
  accentColor: string,
  decoTheme: string
): boolean {
  if (item.kind === "theme") return decoTheme === item.value
  return accentColor === item.value
}

// Discount shown on sale items, rounded to a whole percent (e.g. 100 out of
// 150 -> 33). Null when there is nothing to cross out.
export function discountPercent(
  price: number,
  originalPrice: number | undefined
): number | null {
  if (!originalPrice || originalPrice <= price) return null
  return Math.round((1 - price / originalPrice) * 100)
}

// ---- Weekly recap ("beat your last week", never "beat the others") -------

export type WeekStats = Record<string, number> // week key -> rubies earned

interface WeekSummary {
  thisWeek: number
  lastWeek: number
  best: number // best of the *previous* weeks
}

export function weekSummary(
  stats: WeekStats,
  thisKey: string,
  lastKey: string
): WeekSummary {
  const best = Math.max(
    0,
    ...Object.entries(stats)
      .filter(([key]) => key !== thisKey)
      .map(([, value]) => value)
  )
  return {
    thisWeek: stats[thisKey] ?? 0,
    lastWeek: stats[lastKey] ?? 0,
    best,
  }
}
