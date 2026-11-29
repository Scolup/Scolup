import { periodKey } from "@/features/quests/period"
import { reloadRubies } from "@/features/shop/rubies"
import { rewardsOf, type PromoReward } from "@/features/shop/promoCodes"
import { readWallet, writeWallet } from "@/features/shop/walletStore"
import {
  balanceOf,
  coupon,
  earnNow,
  ownedOf,
  spend,
} from "@/features/shop/wallet"
import { createStore } from "@/lib/createStore"
import { getDB } from "@/services/storage"
import { markDirty } from "@/services/syncSignal"
import {
  adventId,
  ADVENT_DOORS,
  daysLate,
  doorState,
  lateFee,
  lateFeeId,
  openedDays,
  resolveReward,
} from "./calendar"

// The dev preview lives for the lifetime of the current page.
export const previewOpenedDays = createStore<number[]>([])

export async function loadOpenedDays(): Promise<number[]> {
  if (import.meta.env.DEV) return previewOpenedDays.get()
  try {
    const db = await getDB()
    const wallet = await readWallet((key) => db.get("shop", key))
    return openedDays(wallet)
  } catch {
    return []
  }
}

export type OpenStatus =
  | "ok"
  | "opened"
  | "locked"
  | "closed"
  | "poor"
  | "error"

export interface OpenResult {
  status: OpenStatus
  fee: number // rubies charged (or missing, when "poor")
  reward?: PromoReward // set when "ok": what the door really gave
}

// Opens a door in ONE wallet transaction: the "opened" fact, the reward and,
// for a missed door, the fee. Nothing is charged without the door opening,
// and the other way around. Every fact has a deterministic id, so a door
// opened on two devices still pays and rewards once.
export async function openDoor(
  day: number,
  now: Date = new Date()
): Promise<OpenResult> {
  const door = ADVENT_DOORS.find((candidate) => candidate.day === day)
  if (!door) return { status: "error", fee: 0 }
  if (import.meta.env.DEV) {
    const days = previewOpenedDays.get()
    if (days.includes(day)) return { status: "opened", fee: 0 }
    previewOpenedDays.set([...days, day])
    return { status: "ok", fee: 0, reward: resolveReward(door, []) }
  }
  try {
    const db = await getDB()
    const tx = db.transaction("shop", "readwrite")
    const store = tx.objectStore("shop")
    const wallet = await readWallet((key) => store.get(key))

    const state = doorState(day, now, openedDays(wallet))
    const fee = state === "late" ? lateFee(daysLate(day, now)) : 0
    if (state !== "today" && state !== "late") {
      await tx.done
      return { status: state, fee }
    }
    const balance = balanceOf(wallet)
    // The balance can be negative after two offline devices overspent: that
    // must never block a free door.
    if (fee > 0 && balance < fee) {
      await tx.done
      return { status: "poor", fee: fee - Math.max(0, balance) }
    }

    const reward = resolveReward(door, ownedOf(wallet))
    let next = wallet
    let rubies = 0
    for (const part of rewardsOf(reward)) {
      if (part.kind === "rubies") rubies += part.amount
      else if (part.kind === "free-item") next = spend(next, part.itemId, 0)
      else {
        // A better price already earned (a code) is kept.
        const current = next.coupons[part.itemId]
        next = coupon(
          next,
          part.itemId,
          Math.min(part.price, current ?? Infinity)
        )
      }
    }
    // Always written, even for 0 rubies: it is the fact "this door is open".
    next = earnNow(next, adventId(day), rubies, periodKey("weekly", now))
    if (fee > 0) next = spend(next, lateFeeId(day), fee)

    await writeWallet(store, next)
    await tx.done
    await reloadRubies()
    markDirty()
    return { status: "ok", fee, reward }
  } catch {
    return { status: "error", fee: 0 }
  }
}
