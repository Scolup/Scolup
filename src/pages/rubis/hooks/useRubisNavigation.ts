import { Store01Icon, TaskDone01Icon } from "@hugeicons/core-free-icons"
import { useCallback, useEffect } from "react"
import { useSearchParams } from "react-router"
import { ADVENT_TAB } from "@/features/advent/calendar"
import { adventTab, adventTabActive } from "@/pages/advent/AdventTab"
import { triggerHapticLight } from "@/services/haptics"

type Section = "quests" | "boutique" | typeof ADVENT_TAB

const BASE_NAVIGATION = [
  { value: "quests", label: "Quêtes", icon: TaskDone01Icon },
  { value: "boutique", label: "Boutique", icon: Store01Icon },
] as const

function readSection(requested: string | null, adventSeason: boolean): Section {
  if (adventSeason && (requested === ADVENT_TAB || requested === "avent")) {
    return ADVENT_TAB
  }
  if (requested === "boutique") return "boutique"
  return "quests"
}

function navigationParams(params: URLSearchParams, section: Section) {
  const next = new URLSearchParams(params)
  next.delete("tab")
  next.set("nav", section)
  return next
}

export function useRubisNavigation() {
  const [params, setParams] = useSearchParams()
  const adventSeason = adventTabActive(new Date())
  const section = readSection(
    params.get("nav") ?? params.get("tab"),
    adventSeason
  )
  const navigation = adventSeason
    ? [...BASE_NAVIGATION, adventTab]
    : BASE_NAVIGATION

  useEffect(() => {
    if (params.has("tab")) {
      setParams(navigationParams(params, section), { replace: true })
    }
  }, [params, section, setParams])

  const changeSection = useCallback(
    (value: string) => {
      const requested = readSection(value, adventSeason)
      if (requested === section) return
      triggerHapticLight()
      setParams(navigationParams(params, requested), { replace: true })
    },
    [adventSeason, params, section, setParams]
  )

  const offlineText =
    section === ADVENT_TAB
      ? {
          title: "Calendrier indisponible hors ligne",
          description:
            "Tes cases ne peuvent pas être vérifiées tant que tu es déconnecté(e). Reconnecte-toi pour ouvrir tes portes.",
        }
      : {
          title: "Rubis et quêtes indisponibles hors ligne",
          description:
            "Tes rubis, tes quêtes et la boutique ne peuvent pas être vérifiés tant que tu es déconnecté(e). Reconnecte-toi pour voir ton solde à jour.",
        }

  return { section, navigation, changeSection, offlineText }
}
