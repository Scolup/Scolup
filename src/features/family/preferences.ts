import { createStore } from "@/lib/createStore"
import { getSettingSync, setSetting } from "@/services/storage"
import { familyPreferenceKey } from "./storageKeys"

export const familyPreferencesChanged = createStore(0)

export function readFamilyPreference(childId: number, key: string) {
  const value = getSettingSync(familyPreferenceKey(childId, key))
  return typeof value === "string" ? value : ""
}

export async function saveFamilyPreference(
  childId: number,
  key: string,
  value: string
) {
  await setSetting(familyPreferenceKey(childId, key), value.trim())
  familyPreferencesChanged.set(familyPreferencesChanged.get() + 1)
}
