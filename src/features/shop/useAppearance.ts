import { useCallback, useEffect, useRef, useState } from "react"
import { SETTINGS_SYNCED_EVENT } from "@/features/sync/keys"
import { getDB, getSettingSync, setSyncedSettings } from "@/services/storage"
import {
  INVENTORY_USAGE_PREFIX,
  inventoryUsageKey,
  type InventoryHistory,
  type InventoryKind,
} from "./inventoryHistory"
import { FREE_ACCENT_COLORS, SHOP_ITEMS } from "./shopRules"

const SETTING_KEYS = {
  color: "accent-color",
  theme: "deco-theme",
  accessory: "jose-accessory",
} as const

const KINDS: InventoryKind[] = ["color", "theme", "accessory"]
const ACCENT_VALUES = new Set<string>([
  ...FREE_ACCENT_COLORS.map((item) => item.value),
  ...SHOP_ITEMS.filter((item) => item.kind === "accent").map(
    (item) => item.value
  ),
])

type Appearance = Record<InventoryKind, string> & { history: InventoryHistory }

function selection(value: string | boolean | undefined): string {
  return typeof value === "string" ? value : ""
}

function preferredColor(
  value: string | boolean | undefined,
  history: InventoryHistory = {}
): string {
  const saved = selection(value)
  if (ACCENT_VALUES.has(saved)) return saved

  const prefix = inventoryUsageKey("color", "")
  const latest = Object.entries(history)
    .filter(
      ([key]) =>
        key.startsWith(prefix) && ACCENT_VALUES.has(key.slice(prefix.length))
    )
    .sort(([, a], [, b]) => b - a)[0]
  return latest ? latest[0].slice(prefix.length) : FREE_ACCENT_COLORS[0].value
}

function cachedAppearance(): Appearance {
  return {
    color: preferredColor(getSettingSync(SETTING_KEYS.color)),
    theme: selection(getSettingSync(SETTING_KEYS.theme)),
    accessory: selection(getSettingSync(SETTING_KEYS.accessory)),
    history: {},
  }
}

async function readAppearance(): Promise<Appearance> {
  const db = await getDB()
  const tx = db.transaction(["settings", "meta"])
  const settings = tx.objectStore("settings")
  const meta = tx.objectStore("meta")
  const usageRange = IDBKeyRange.bound(
    INVENTORY_USAGE_PREFIX,
    `${INVENTORY_USAGE_PREFIX}\uffff`
  )
  const [color, theme, accessory, keys, usages] = await Promise.all([
    settings.get(SETTING_KEYS.color),
    settings.get(SETTING_KEYS.theme),
    settings.get(SETTING_KEYS.accessory),
    settings.getAllKeys(usageRange),
    settings.getAll(usageRange),
  ])
  const entries = await Promise.all(
    keys
      .filter((_, index) => usages[index] === true)
      .map(async (key) => [key, (await meta.get(`s:${key}`)) ?? 0] as const)
  )
  await tx.done
  const history = Object.fromEntries(entries)
  return {
    color: preferredColor(color, history),
    theme: selection(theme),
    accessory: selection(accessory),
    history,
  }
}

export function useAppearance() {
  const [appearance, setAppearance] = useState(cachedAppearance)
  const current = useRef(appearance)
  const revision = useRef(0)

  const reload = useCallback(async () => {
    const pending = ++revision.current
    const next = await readAppearance()
    if (pending !== revision.current) return
    current.current = next
    setAppearance(next)
  }, [])

  useEffect(() => {
    const refresh = () => void reload().catch(() => {})
    refresh()
    window.addEventListener(SETTINGS_SYNCED_EVENT, refresh)
    return () => {
      revision.current += 1
      window.removeEventListener(SETTINGS_SYNCED_EVENT, refresh)
    }
  }, [reload])

  const updateAppearance = useCallback(
    (kind: InventoryKind, value: string) => {
      if (kind === "color" && !ACCENT_VALUES.has(value)) return
      const before = current.current
      const next = {
        ...before,
        [kind]: value,
        history: { ...before.history },
      }
      if (kind === "color") next.theme = ""

      const changes: Record<string, string | boolean> = {}
      const usedAt = Date.now()
      for (const key of KINDS) {
        if (before[key] !== next[key]) changes[SETTING_KEYS[key]] = next[key]

        const oldItem = key === "color" && before.theme ? "" : before[key]
        const newItem = key === "color" && next.theme ? "" : next[key]
        if (oldItem === newItem) continue
        for (const item of [oldItem, newItem]) {
          if (!item) continue
          const usage = inventoryUsageKey(key, item)
          changes[usage] = true
          next.history[usage] = usedAt
        }
      }
      if (kind === "color") changes[SETTING_KEYS.theme] = ""
      if (Object.keys(changes).length === 0) return
      changes[SETTING_KEYS[kind]] = value

      revision.current += 1
      current.current = next
      setAppearance(next)
      void setSyncedSettings(changes, usedAt)
        .then(reload)
        .catch(() => {})
    },
    [reload]
  )

  return { appearance, updateAppearance }
}
