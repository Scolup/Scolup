import { periodKey } from "@/features/quests/period"
import { reloadRubies } from "@/features/shop/rubies"
import { rewardsOf } from "@/features/shop/promoCodes"
import { readWallet, writeWallet } from "@/features/shop/walletStore"
import {
  balanceOf,
  coupon,
  earnNow,
  hasEarned,
  ownedOf,
  spend,
} from "@/features/shop/wallet"
import { getDB } from "@/services/storage"
import { createStore } from "@/lib/createStore"
import { markDirty } from "@/services/syncSignal"
import {
  adventActive,
  adventId,
  ADVENT_DOORS,
  CHALET_GIFTS,
  CHALET_INVITATION_DAY,
  daysLate,
  doorState,
  lateFee,
  lateFeeId,
  openedDays,
  resolveReward,
  type AdventReward,
} from "./calendar"

const CHALET_DOOR_ID = adventId(CHALET_INVITATION_DAY)
const CHALET_VISIT_ID = `${CHALET_DOOR_ID}:chalet-visited`
const chaletGiftId = (id: number) => `${CHALET_DOOR_ID}:chalet-gift:${id}`
const emptyProgress = {
  opened: [] as number[],
  chaletVisited: false,
  chaletGifts: [] as number[],
}

// The early invitation is temporary. Gifts use the same wallet in dev and production.
export const chaletPreview = createStore({
  invitationOpened: false,
  chaletVisited: false,
})

export async function loadAdventProgress() {
  try {
    const db = await getDB()
    const wallet = await readWallet((key) => db.get("shop", key))
    return {
      opened: openedDays(wallet),
      chaletVisited: hasEarned(wallet, CHALET_VISIT_ID),
      chaletGifts: CHALET_GIFTS.filter(({ id }) =>
        hasEarned(wallet, chaletGiftId(id))
      ).map(({ id }) => id),
    }
  } catch {
    return emptyProgress
  }
}

export async function recordChaletVisit() {
  if (import.meta.env.DEV) {
    const progress = chaletPreview.get()
    if (progress.invitationOpened) {
      chaletPreview.set({ ...progress, chaletVisited: true })
    }
    return
  }
  const db = await getDB()
  const tx = db.transaction("shop", "readwrite")
  const wallet = await readWallet((key) => tx.store.get(key))
  if (
    !hasEarned(wallet, CHALET_DOOR_ID) ||
    hasEarned(wallet, CHALET_VISIT_ID)
  ) {
    await tx.done
    return
  }
  // Keep the visit synced like an opened door, without crediting rubies.
  const next = earnNow(
    wallet,
    CHALET_VISIT_ID,
    0,
    periodKey("weekly", new Date())
  )
  await writeWallet(tx.store, next)
  await tx.done
  await reloadRubies()
  markDirty()
}

export async function collectChaletGift(id: number, now = new Date()) {
  const gift = CHALET_GIFTS.find((gift) => gift.id === id)
  if (!gift) return null
  const { reward } = gift
  const preview = import.meta.env.DEV && chaletPreview.get().invitationOpened
  if (!preview && !adventActive(now)) return null
  const db = await getDB()
  const tx = db.transaction("shop", "readwrite")
  const wallet = await readWallet((key) => tx.store.get(key))
  const key = chaletGiftId(id)
  if (
    (!preview && !hasEarned(wallet, CHALET_DOOR_ID)) ||
    hasEarned(wallet, key)
  ) {
    await tx.done
    return null
  }
  let next = wallet
  if (reward.kind === "price") {
    next = coupon(
      next,
      reward.itemId,
      Math.min(reward.price, next.coupons[reward.itemId] ?? Infinity)
    )
  } else if (reward.kind === "free-item") {
    next = spend(next, reward.itemId, 0)
  }
  next = earnNow(
    next,
    key,
    reward.kind === "rubies" ? reward.amount : 0,
    periodKey("weekly", now)
  )
  await writeWallet(tx.store, next)
  await tx.done
  await reloadRubies()
  markDirty()
  return reward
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
  reward?: AdventReward // set when "ok": what the door really gave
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
  if (import.meta.env.DEV && day === CHALET_INVITATION_DAY) {
    const progress = chaletPreview.get()
    if (progress.invitationOpened) return { status: "opened", fee: 0 }
    chaletPreview.set({ ...progress, invitationOpened: true })
    return { status: "ok", fee: 0, reward: door.reward }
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
    for (const part of reward.kind === "chalet-invitation"
      ? []
      : rewardsOf(reward)) {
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
