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
import { markDirty } from "@/services/syncSignal"
import { getDevState } from "@/services/dev"
import {
  adventActive,
  adventId,
  ADVENT_DOORS,
  CHALET_GIFTS,
  CHALET_INVITATION_DAY,
  doorFee,
  doorState,
  getChaletGifts,
  lateFeeId,
  openedDays,
  resolveReward,
  type AdventReward,
} from "./calendar"
import { SHOP_ITEMS } from "@/features/shop/shopRules"

const CHALET_DOOR_ID = adventId(CHALET_INVITATION_DAY)
const CHALET_VISIT_ID = `${CHALET_DOOR_ID}:chalet-visited`
const chaletGiftId = (id: number) => `${CHALET_DOOR_ID}:chalet-gift:${id}`
const emptyProgress = {
  opened: [] as number[],
  chaletVisited: false,
  chaletGifts: [] as number[],
  chaletGiftsList: CHALET_GIFTS,
}

export async function loadAdventProgress() {
  try {
    const db = await getDB()
    const wallet = await readWallet((key) => db.get("shop", key))
    const activeGifts = getChaletGifts(wallet, chaletGiftId)
    return {
      opened: openedDays(wallet),
      chaletVisited: hasEarned(wallet, CHALET_VISIT_ID),
      chaletGifts: activeGifts
        .filter(({ id }) => hasEarned(wallet, chaletGiftId(id)))
        .map(({ id }) => id),
      chaletGiftsList: activeGifts,
    }
  } catch {
    return emptyProgress
  }
}

export async function recordChaletVisit() {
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
  if (!adventActive(now)) return null
  const db = await getDB()
  const tx = db.transaction("shop", "readwrite")
  const wallet = await readWallet((key) => tx.store.get(key))
  const key = chaletGiftId(id)
  if (!hasEarned(wallet, CHALET_DOOR_ID) || hasEarned(wallet, key)) {
    await tx.done
    return null
  }

  let giftReward = CHALET_GIFTS.find((g) => g.id === id)?.reward
  if (!giftReward) {
    await tx.done
    return null
  }

  let next = wallet
  if (id === 2) {
    const owned = ownedOf(next)
    const unboughtAccents = SHOP_ITEMS.filter(
      (item) => item.kind === "accent" && !owned.includes(item.id)
    )
    if (unboughtAccents.length === 0) {
      await tx.done
      return null
    }
    const chosen =
      unboughtAccents[Math.floor(Math.random() * unboughtAccents.length)]
    giftReward = { kind: "price", itemId: chosen.id, price: 50 }
  }

  const { reward } = { reward: giftReward }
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
  try {
    const db = await getDB()
    const tx = db.transaction("shop", "readwrite")
    const store = tx.objectStore("shop")
    const wallet = await readWallet((key) => store.get(key))

    const state = doorState(day, now, openedDays(wallet))
    const fee = state === "late" ? doorFee(door, now) : 0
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

    // In dev mode, opening a day must not save it to sync:
    // we only simulate the open locally without writing to the wallet or marking dirty.
    const dev = getDevState()
    if (import.meta.env.DEV && (dev.unlocked || dev.rubies !== null)) {
      return { status: "ok", fee, reward }
    }

    await writeWallet(store, next)
    await tx.done
    await reloadRubies()
    markDirty()
    return { status: "ok", fee, reward }
  } catch {
    return { status: "error", fee: 0 }
  }
}
