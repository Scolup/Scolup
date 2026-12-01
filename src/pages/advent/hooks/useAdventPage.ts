import { useCallback, useEffect, useMemo, useState } from "react"
import { celebrate } from "@/lib/celebrate"
import {
  triggerHapticLight,
  triggerHapticNope,
  triggerHapticReward,
} from "@/services/haptics"
import { getSyncStatus, onSyncStatus } from "@/services/cloudSync"
import { useRubies } from "@/features/shop/useRubies"
import { useAdvent } from "@/features/advent/useAdvent"
import { openDoor, type OpenResult } from "@/features/advent/advent"
import {
  adventActive,
  ADVENT_DOORS,
  adventToday,
  CHALET_GIFTS,
  CHALET_INVITATION_DAY,
  CHALET_INVITATION_LINE,
  daysLate,
  doorState,
  lateFee,
  type AdventReward,
  type DoorState,
} from "@/features/advent/calendar"
import {
  adventErrorLine,
  adventGreeting,
  day24Line,
  doneTodayLine,
  lateLine,
  lockedLine,
  teaseLine,
  todayLine,
} from "@/features/advent/adventLines"
import type { JoseMood } from "@/features/shop/vaultLines"

export interface DoorView {
  day: number
  state: DoorState
  fee: number // what opening costs: 0 unless the door is missed
  mystery: boolean // the amount stays hidden until the door opens
  unavailable: boolean
  size: "small" | "tall" | "wide" | "extra-wide" | "large"
}

function doorSize(reward: AdventReward, mystery: boolean): DoorView["size"] {
  // The size of a mystery case must not give away what is inside.
  if (mystery) return "small"
  if (reward.kind === "bundle" || reward.kind === "chalet-invitation")
    return "large"
  if (reward.kind !== "rubies") return "wide"
  if (reward.amount >= 50) return "large"
  if (reward.amount >= 35) return "extra-wide"
  if (reward.amount >= 25) return "wide"
  return reward.amount >= 15 ? "tall" : "small"
}

export interface AdventSpeech {
  text: string
  mood: JoseMood
  tick: number // grows with every line, so a repeated mood replays its animation
}

// The sheet that opens on a door: first the price of a missed door, then the
// reward once it is open.
export interface DoorSheet {
  day: number
  fee: number
  busy: boolean
  result: OpenResult | null
  tick: number
}

interface Notice {
  text: string
  tone: "success" | "error"
}

function failureText(result: OpenResult): string {
  if (result.status === "poor") return `Il te manque ${result.fee} rubis.`
  if (result.status === "opened") return "Cette case est déjà ouverte."
  if (result.status === "locked") return "Cette case n’est pas encore ouverte."
  if (result.status === "closed") return "Le calendrier est terminé."
  return "Impossible d’ouvrir la case pour le moment."
}

export function useAdventPage({ onSeeShop }: { onSeeShop: () => void }) {
  const rubies = useRubies()
  const { opened, chaletVisited, chaletGifts } = useAdvent()
  const giftsRemaining = CHALET_GIFTS.length - chaletGifts.length
  // NOTE: frozen at mount. A screen left open past midnight keeps yesterday's
  // doors until it is reopened; openDoor re-checks with its own clock.
  const [now] = useState(() => new Date())
  const [offline, setOffline] = useState(() => getSyncStatus().offline)
  useEffect(() => onSyncStatus(() => setOffline(getSyncStatus().offline)), [])

  const [spoken, setSpoken] = useState<AdventSpeech | null>(null)
  const [sheet, setSheet] = useState<DoorSheet | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [justOpened, setJustOpened] = useState<number | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  const doors: DoorView[] = useMemo(
    () =>
      ADVENT_DOORS.map(({ day, reward, mystery = false }) => {
        const state =
          import.meta.env.DEV &&
          day === CHALET_INVITATION_DAY &&
          !opened.includes(day)
            ? "today"
            : doorState(day, now, opened)
        return {
          day,
          state,
          fee: state === "late" ? lateFee(daysLate(day, now)) : 0,
          mystery,
          unavailable: day === CHALET_INVITATION_DAY && giftsRemaining === 0,
          size: doorSize(reward, mystery),
        }
      }),
    [now, opened, giftsRemaining]
  )

  // Until José is touched or a door answers, his line follows the day.
  const today = adventToday(now)
  const resting: AdventSpeech = opened.includes(CHALET_INVITATION_DAY)
    ? {
        text: chaletVisited ? "Joyeux Noël !" : CHALET_INVITATION_LINE,
        mood: "idle",
        tick: 0,
      }
    : today === CHALET_INVITATION_DAY
      ? { text: day24Line(), mood: "idle", tick: 0 }
      : today !== null && !opened.includes(today)
        ? { text: todayLine(""), mood: "hint-beckon", tick: 0 }
        : today !== null && opened.includes(today)
          ? { text: doneTodayLine(""), mood: "idle", tick: 0 }
          : { text: adventGreeting(""), mood: "idle", tick: 0 }
  const speech =
    chaletVisited && spoken?.text === CHALET_INVITATION_LINE
      ? resting
      : (spoken ?? resting)

  const say = (text: string, mood: JoseMood) =>
    setSpoken((previous) => ({
      text,
      mood,
      tick: (previous?.tick ?? 0) + 1,
    }))

  const dismissNotice = useCallback(() => setNotice(null), [])
  const openShop = useCallback(() => {
    setSheetOpen(false)
    onSeeShop()
  }, [onSeeShop])

  const run = async (day: number, fee: number) => {
    const preview = import.meta.env.DEV && day === CHALET_INVITATION_DAY
    if (!preview && getSyncStatus().offline) {
      setNotice({
        text: "Reconnecte-toi pour ouvrir cette case.",
        tone: "error",
      })
      return
    }
    setSheet({ day, fee, busy: true, result: null, tick: 0 })
    const result = await openDoor(day, new Date())
    if (result.status !== "ok") {
      setSheetOpen(false)
      setSheet(null)
      setNotice({ text: failureText(result), tone: "error" })
      if (result.status === "error") say(adventErrorLine(speech.text), "nope")
      return
    }
    triggerHapticReward()
    celebrate()
    setJustOpened(day)
    if (day === CHALET_INVITATION_DAY) say(CHALET_INVITATION_LINE, "idle")
    setSheet({ day, fee: result.fee, busy: false, result, tick: 1 })
    setSheetOpen(true)
  }

  const tapDoor = (door: DoorView) => {
    if (sheet?.busy || door.unavailable) return
    triggerHapticLight()
    if (door.state === "opened" && door.day === CHALET_INVITATION_DAY) {
      setSheet({
        day: door.day,
        fee: 0,
        busy: false,
        result: { status: "ok", fee: 0, reward: { kind: "chalet-invitation" } },
        tick: 1,
      })
      setSheetOpen(true)
    } else if (door.state === "today") {
      void run(door.day, 0)
    } else if (door.state === "late") {
      setSheet({
        day: door.day,
        fee: door.fee,
        busy: false,
        result: null,
        tick: 0,
      })
      setSheetOpen(true)
    } else if (door.state === "locked") {
      triggerHapticNope()
      say(lockedLine(speech.text), "nope")
    } else if (door.state === "opened") {
      const message = ADVENT_DOORS.find((d) => d.day === door.day)?.message
      if (message) say(message, "idle")
    }
  }

  const confirm = () => {
    if (!sheet || sheet.busy || sheet.result) return
    void run(sheet.day, sheet.fee)
  }

  // Touching José in the sheet replays his happy animation.
  const replay = () =>
    setSheet((current) =>
      current ? { ...current, tick: current.tick + 1 } : current
    )

  return {
    active: adventActive(now),
    offline,
    chaletVisited,
    giftsRemaining,
    rubies,
    doors,
    speech,
    teaseJose: () => say(teaseLine(speech.text), "hint-wink"),
    sheet,
    sheetOpen,
    justOpened,
    notice,
    tapDoor,
    confirm,
    replay,
    closeSheet: () => setSheetOpen(false),
    openShop,
    dismissNotice,
    lateText: sheet ? lateLine(sheet.fee) : "",
  }
}
