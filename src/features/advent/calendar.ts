// Pure rules of the advent calendar: the 24 doors, which one is open to whom,
// and what a missed door costs. No React, no IndexedDB.
//
// CHANGE A REWARD -> edit its door in ADVENT_DOORS. Item ids must exist in
//                    SHOP_ITEMS (shopRules.ts).

import { daysUntil, toDayKey } from "@/lib/dates"
import { hasEarned, ownedOf, type Wallet } from "@/features/shop/wallet"
import {
  NEW_YEAR_THEME_ITEM,
} from "@/features/shop/decoThemes"
import {
  rewardsOf,
  type PromoReward,
  type SimpleReward,
} from "@/features/shop/promoCodes"
import { SHOP_ITEMS } from "@/features/shop/shopRules"

export const ADVENT_TAB = "advent"
export const ADVENT_DAYS = 24
export const CHALET_INVITATION_DAY = ADVENT_DAYS
export const CHALET_GIFTS: readonly { id: number; reward: SimpleReward }[] = [
  { id: 1, reward: { kind: "rubies", amount: 100 } },
  { id: 2, reward: { kind: "price", itemId: "accent-bordeaux", price: 50 } },
  { id: 3, reward: { kind: "rubies", amount: 50 } },
  { id: 4, reward: { kind: "free-item", itemId: NEW_YEAR_THEME_ITEM } },
]

export function getChaletGifts(
  wallet: Wallet,
  chaletGiftIdKey: (id: number) => string
): readonly { id: number; reward: SimpleReward }[] {
  const owned = ownedOf(wallet)
  const accentItems = SHOP_ITEMS.filter((item) => item.kind === "accent")
  const allAccentsOwned = accentItems.every((item) => owned.includes(item.id))
  const gift2Collected = hasEarned(wallet, chaletGiftIdKey(2))

  return CHALET_GIFTS.map((gift) => {
    if (gift.id === 2 && allAccentsOwned && !gift2Collected) {
      return null
    }
    return gift
  }).filter(Boolean) as { id: number; reward: SimpleReward }[]
}
export const CHALET_INVITATION_LINE = "Je t’invite dans mon chalet !"
const YEAR = 2026
const DECEMBER = 11

const FIRST_DAY = new Date(YEAR, DECEMBER, 1)
// Same end as the Noël collection of the shop: nothing opens after it.
const CLOSES_AT = new Date("2026-12-26T00:00:00")

// A door still shut after its day can be opened against rubies: cheap while
// it is recent, dearer once it is old.
export const RECENT_DAYS = 3
export const RECENT_FEE = 25
export const OLD_FEE = 50

// What an item the student already owns turns into.
const OWNED_FALLBACK_RUBIES = 15

export type AdventReward = PromoReward | { kind: "chalet-invitation" }

export interface AdventDoor {
  day: number
  reward: AdventReward
  // The door hides its amount behind a "?" until it is opened.
  mystery?: boolean
  // A coupon door: if its item is already owned, offer these in order.
  alternatives?: readonly SimpleReward[]
  // Rubies given when no item left to offer on a coupon door.
  ownedFallback?: number
  // Stays free when opened after its day (no catch-up fee).
  lateFree?: boolean
  // What José says when the door opens.
  message: string
}

const rubies = (amount: number): SimpleReward => ({ kind: "rubies", amount })
const price = (itemId: string, amount: number): SimpleReward => ({
  kind: "price",
  itemId,
  price: amount,
})

export const ADVENT_DOORS: readonly AdventDoor[] = [
  {
    day: 1,
    reward: rubies(10),
    message: "Premier décembre, premier tour de clé. Le coffre se réveille.",
  },
  {
    day: 2,
    reward: rubies(10),
    lateFree: true,
    message: "Chut… j’ai entendu des grelots dans le couloir.",
  },
  {
    day: 3,
    reward: price("accent-sapin", 150),
    alternatives: [price("accent-neige", 150), price("accent-pain-epice", 180)],
    lateFree: true,
    message:
      "Le sapin est au salon, moi je suis dans le coffre. Chacun sa place. Tiens, un petit prix sur le vert des sapins.",
  },
  {
    day: 4,
    reward: rubies(15),
    mystery: true,
    message: "Les boules de Noël s’emmêlent toutes seules. Je l’ai vu.",
  },
  {
    day: 5,
    reward: rubies(10),
    message: "Une case de plus. Tu prends goût au cliquetis, on dirait.",
  },
  {
    day: 6,
    reward: rubies(10),
    message:
      "J’ai goûté un pain d’épice. Les cadenas n’ont pas de dents, mais l’intention y était.",
  },
  {
    day: 7,
    reward: rubies(25),
    mystery: true,
    message: "Une semaine déjà ! Devine ce que j’ai glissé derrière le numéro.",
  },
  {
    day: 8,
    reward: price("accent-neige", 150),
    alternatives: [price("accent-sapin", 150), price("accent-pain-epice", 180)],
    message:
      "Il neige peut-être dehors. Ici, le coffre reste bien au chaud. Et le blanc neige est moins cher.",
  },
  {
    day: 9,
    reward: rubies(10),
    message:
      "Le 9 est un cadenas qui a perdu sa clé. Moi, je garde précieusement la mienne.",
  },
  {
    day: 10,
    reward: rubies(15),
    message: "Dix cases. Le coffre se vide, mais pas mes secrets.",
  },
  {
    day: 11,
    reward: rubies(10),
    message: "Un cadeau, c’est comme un code : mieux vaut ne pas le secouer.",
  },
  {
    day: 12,
    reward: rubies(15),
    message: "À mi-chemin ! Les pères Noël font déjà leurs étirements.",
  },
  {
    day: 13,
    reward: rubies(10),
    mystery: true,
    message:
      "Treize, dit-on, porte malheur. Rassure-toi : cette case est pleine de bonnes surprises.",
  },
  {
    day: 14,
    reward: price("accent-pain-epice", 180),
    alternatives: [price("accent-sapin", 150), price("accent-neige", 150)],
    message:
      "Deux semaines ! Mes ressorts en sont tout émus. Du pain d’épice, ça te dit ?",
  },
  {
    day: 15,
    reward: rubies(10),
    message: "Si tu entends du papier cadeau qui se froisse, ce n’est pas moi.",
  },
  {
    day: 16,
    reward: rubies(15),
    message: "Les guirlandes clignotent, moi je cligne des yeux. Même rythme.",
  },
  {
    day: 17,
    reward: rubies(40),
    mystery: true,
    message: "Plus que sept cases. Je ne dirai rien, mais je sens le cadeau.",
  },
  {
    day: 18,
    reward: rubies(15),
    message: "Une pensée pour ceux qui écrivent leur liste au dernier moment.",
  },
  {
    day: 19,
    reward: rubies(10),
    mystery: true,
    message: "Je cache quelque chose derrière chaque numéro. Même le 19.",
  },
  {
    day: 20,
    reward: rubies(25),
    message: "Vingt ! On a presque fini de vider le coffre.",
  },
  {
    day: 21,
    reward: rubies(20),
    mystery: true,
    message:
      "Le jour le plus court de l’année. Heureusement, le coffre ne ferme pas à 17 h.",
  },
  {
    day: 22,
    reward: price("theme-noel", 300),
    message:
      "Plus que deux nuits. Ne dis rien, mais je prépare quelque chose. En attendant : la neige sur tous tes écrans, à moitié prix.",
  },
  {
    day: 23,
    reward: rubies(35),
    message: "Demain, c’est la grande case. Je n’en dors plus.",
  },
  {
    day: CHALET_INVITATION_DAY,
    reward: { kind: "chalet-invitation" },
    message: CHALET_INVITATION_LINE,
  },
]

function doorDate(day: number): Date {
  return new Date(YEAR, DECEMBER, day)
}

// Wallet fact marking a door as opened. Deterministic, so two devices opening
// the same door create the same entry and it counts once.
export function adventId(day: number): string {
  return `advent:${toDayKey(doorDate(day))}`
}

// Wallet fact for the fee paid to open a door late (same id on every device:
// the fee is charged once).
export function lateFeeId(day: number): string {
  return `advent-late:${toDayKey(doorDate(day))}`
}

export function openedDays(wallet: Wallet): number[] {
  return ADVENT_DOORS.filter((door) =>
    hasEarned(wallet, adventId(door.day))
  ).map((door) => door.day)
}

// The calendar exists from 1 December until the Noël collection ends.
export function adventActive(now: Date): boolean {
  return now >= FIRST_DAY && now < CLOSES_AT
}

// The day whose door is free today (none on 25 December).
export function adventToday(now: Date): number | null {
  if (!adventActive(now) || now.getDate() > ADVENT_DAYS) return null
  return now.getDate()
}

// Days since the door's day: 0 today, above 0 when missed, below 0 when it is
// still to come.
export function daysLate(day: number, now: Date): number {
  return -daysUntil(doorDate(day), now)
}

// "Less than 3 days ago" is 1 or 2 days late; from 3 days on the door is old.
export function lateFee(late: number): number {
  return late < RECENT_DAYS ? RECENT_FEE : OLD_FEE
}

// What opening a missed door costs. A door marked lateFree stays free.
export function doorFee(door: AdventDoor, now: Date): number {
  return door.lateFree ? 0 : lateFee(daysLate(door.day, now))
}

export type DoorState = "opened" | "today" | "late" | "locked" | "closed"

export function doorState(
  day: number,
  now: Date,
  opened: readonly number[]
): DoorState {
  if (opened.includes(day)) return "opened"
  if (!adventActive(now)) return "closed"
  const late = daysLate(day, now)
  if (late < 0) return "locked"
  return late === 0 ? "today" : "late"
}

// An owned item is no prize: the door offers its next item, then rubies.
export function resolveReward(
  door: AdventDoor,
  owned: readonly string[]
): AdventReward {
  if (door.reward.kind === "chalet-invitation") return door.reward
  const ownedSet = new Set(owned)
  const parts = rewardsOf(door.reward).map((part): SimpleReward => {
    if (part.kind === "rubies" || !ownedSet.has(part.itemId)) return part
    const next = door.alternatives?.find(
      (candidate) =>
        (candidate.kind === "free-item" || candidate.kind === "price") &&
        !ownedSet.has(candidate.itemId)
    )
    return next ?? rubies(door.ownedFallback ?? OWNED_FALLBACK_RUBIES)
  })

  return parts.length === 1 ? parts[0] : { kind: "bundle", rewards: parts }
}

// Doors whose day is behind us and that are still shut.
export function missedDays(now: Date, opened: readonly number[]): number[] {
  return ADVENT_DOORS.filter(
    (door) => doorState(door.day, now, opened) === "late"
  ).map((door) => door.day)
}
