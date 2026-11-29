import { useEffect, useState } from "react"
import { subscribeRubies } from "@/features/shop/rubies"
import { loadOpenedDays, previewOpenedDays } from "./advent"

// Reload when a door is opened locally or the wallet is synced.
export function useAdvent(): { opened: number[]; ready: boolean } {
  const [opened, setOpened] = useState<number[]>([])
  const [ready, setReady] = useState(false)
  const preview = previewOpenedDays.use()

  useEffect(() => {
    if (import.meta.env.DEV) return
    let latestRead = 0
    const load = async () => {
      const read = ++latestRead
      const days = await loadOpenedDays()
      if (read === latestRead) {
        setOpened(days)
        setReady(true)
      }
    }
    void load()
    const unsubscribe = subscribeRubies(load)
    return () => {
      latestRead++
      unsubscribe()
    }
  }, [])

  return import.meta.env.DEV
    ? { opened: preview, ready: true }
    : { opened, ready }
}
