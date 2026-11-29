import { ADVENT_TAB, adventToday } from "./calendar"
import { useAdvent } from "./useAdvent"

// Everything the home page needs from the calendar: a badge and a destination,
// or null outside the season / once today's door is open.
export const ADVENT_SHORTCUT_PATH = `/rubis?tab=${ADVENT_TAB}`

export function useAdventShortcut(): { day: number } | null {
  const { opened, ready } = useAdvent()
  const today = adventToday(new Date())
  if (!ready || today === null || opened.includes(today)) return null
  return { day: today }
}
