import { useCallback } from "react"
import { useSearchParams } from "react-router"
import { triggerHapticLight } from "@/services/haptics"
import { ADVENT_TAB } from "@/features/advent/calendar"
// ADVENT: the only imports of the calendar in the hub's tab logic.
import { adventTab, adventTabActive } from "@/pages/advent/AdventTab"
import type { RubisTabDef } from "../components/RubisTabs"

type Tab = "quests" | "shop" | typeof ADVENT_TAB

const BASE_TABS: readonly RubisTabDef<Tab>[] = [
  { value: "quests", label: "Quêtes" },
  { value: "shop", label: "Boutique" },
]

function readTab(requested: string | null, adventSeason: boolean): Tab {
  if (adventSeason && (requested === ADVENT_TAB || requested === "avent")) {
    return ADVENT_TAB
  }
  if (requested === "boutique") return "shop"
  return "quests"
}

function tabParam(next: Tab): Record<string, string> {
  if (next === "shop") return { tab: "boutique" }
  if (next === ADVENT_TAB) return { tab: ADVENT_TAB }
  return {}
}

function offlineCopy(tab: Tab) {
  if (tab === ADVENT_TAB) {
    return {
      title: "Calendrier indisponible hors ligne",
      description:
        "Tes cases ne peuvent pas être vérifiées tant que tu es déconnecté(e). Reconnecte-toi pour ouvrir tes portes.",
    }
  }
  return {
    title: "Rubis et quêtes indisponibles hors ligne",
    description:
      "Tes rubis, tes quêtes et la boutique ne peuvent pas être vérifiés tant que tu es déconnecté(e). Reconnecte-toi pour voir ton solde à jour.",
  }
}

// The hub's three-way switch, URL included. The seasonal tab is appended here
// and nowhere else; after December BASE_TABS is all that remains.
export function useRubisTabs() {
  const [params, setParams] = useSearchParams()
  const adventSeason = adventTabActive(new Date())
  const tab = readTab(params.get("tab"), adventSeason)
  const tabs = adventSeason ? [...BASE_TABS, adventTab] : BASE_TABS

  const changeTab = useCallback(
    (next: Tab) => {
      triggerHapticLight()
      setParams(tabParam(next), { replace: true })
    },
    [setParams]
  )

  return {
    tab,
    tabs,
    changeTab,
    offlineText: offlineCopy(tab),
    showTools: tab !== "quests",
  }
}
