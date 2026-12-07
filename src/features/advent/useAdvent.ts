import { useEffect, useState } from "react"
import { subscribeRubies } from "@/features/shop/rubies"
import { loadAdventProgress } from "./advent"
import { CHALET_GIFTS } from "./calendar"

// Reload when a door is opened locally or the wallet is synced.
export function useAdvent() {
  const [progress, setProgress] = useState({
    opened: [] as number[],
    chaletVisited: false,
    chaletGifts: [] as number[],
    chaletGiftsList: CHALET_GIFTS,
    ready: false,
  })
  useEffect(() => {
    let latestRead = 0
    const load = async () => {
      const read = ++latestRead
      const saved = await loadAdventProgress()
      if (read === latestRead) {
        setProgress({ ...saved, ready: true })
      }
    }
    void load()
    const unsubscribe = subscribeRubies(load)
    return () => {
      latestRead++
      unsubscribe()
    }
  }, [])

  return progress
}
