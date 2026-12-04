import { ld } from "@/services/litedirecte"

export function familyStorageKey(key: string) {
  const account = ld.auth.getAccount()
  return account && ld.auth.isFamilyAccount()
    ? `family:${account.typeCompte}:${account.id}:${key}`
    : key
}

export function familyPreferenceKey(childId: number, key: string) {
  return familyStorageKey(`child:${childId}:${key}`)
}
