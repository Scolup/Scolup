import { useEffect, useState } from "react"
import { subscribeRubies } from "@/features/shop/rubies"
import { chaletPreview, loadAdventProgress } from "./advent"
import { CHALET_INVITATION_DAY } from "./calendar"

// Reload when a door is opened locally or the wallet is synced.
export function useAdvent() {
  const [progress, setProgress] = useState({
    opened: [] as number[],
    chaletVisited: false,
    chaletGifts: [] as number[],
    ready: false,
  })
  const preview = chaletPreview.use()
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

  if (!import.meta.env.DEV) return progress
  const opened = progress.opened.filter((day) => day !== CHALET_INVITATION_DAY)
  if (preview.invitationOpened) opened.push(CHALET_INVITATION_DAY)
  return {
    ...progress,
    opened,
    chaletVisited: preview.chaletVisited,
  }
}
