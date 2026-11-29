import { useEffect, useState } from "react"
import { subscribeRubies } from "@/features/shop/rubies"
import { loadOpenedDays } from "./advent"

// The doors already opened. Reloads whenever the wallet changes (opening a
// door goes through reloadRubies, which notifies). `ready` turns true after
// the first read.
export function useAdvent(): { opened: number[]; ready: boolean } {
  const [opened, setOpened] = useState<number[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const load = () =>
      void loadOpenedDays().then((days) => {
        setOpened(days)
        setReady(true)
      })
    load()
    return subscribeRubies(load)
  }, [])

  return { opened, ready }
}
