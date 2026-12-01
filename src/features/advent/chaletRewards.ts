import { weekKey } from "@/features/quests/period"
import type { Wallet } from "@/features/shop/wallet"
import {
  adventId,
  CHALET_GIFTS,
  CHALET_INVITATION_DATE,
  CHALET_INVITATION_DAY,
} from "./calendar"

const CHALET_DOOR_ID = adventId(CHALET_INVITATION_DAY)
export const CHALET_VISIT_ID = `${CHALET_DOOR_ID}:chalet-visited`
export const chaletGiftId = (id: number) =>
  `${CHALET_DOOR_ID}:chalet-gift:${id}`

const invitationWeek = weekKey(CHALET_INVITATION_DATE)

export function hasChaletInvitation(wallet: Wallet): boolean {
  return wallet.earned[CHALET_DOOR_ID]?.w === invitationWeek
}

export function canCollectChaletGift(wallet: Wallet, now: Date): boolean {
  return now >= CHALET_INVITATION_DATE && hasChaletInvitation(wallet)
}

export function cleanChaletCosmetics(wallet: Wallet): Wallet {
  const validInvitation = hasChaletInvitation(wallet)
  let clean = wallet
  for (const { id, reward } of CHALET_GIFTS) {
    if (reward.kind !== "free-item") continue
    const key = chaletGiftId(id)
    if (validInvitation && wallet.earned[key]?.w === invitationWeek) continue
    if (
      !(
        reward.itemId in wallet.spent ||
        key in wallet.earned ||
        key in wallet.claimed
      )
    )
      continue
    if (clean === wallet) {
      clean = {
        ...wallet,
        spent: { ...wallet.spent },
        earned: { ...wallet.earned },
        claimed: { ...wallet.claimed },
      }
    }
    delete clean.spent[reward.itemId]
    delete clean.earned[key]
    delete clean.claimed[key]
  }
  return clean
}
