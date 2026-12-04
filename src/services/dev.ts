// Outils de développement : horloge simulée, solde de rubis et articles
// débloqués. Tout reste sur cet appareil : rien n'est écrit dans les stores
// synchronisés (portefeuille, quêtes, réglages) ni dans le cloud.

const STORAGE_KEY = "scolup:dev"
const MAX_DEV_RUBIES = 9_999_999

export interface DevState {
  rubies: number | null // null = vrai solde
  owned: string[] // achats simulés, jamais synchronisés
  unlocked: boolean // tous les articles de la boutique
  clockOffset: number | null // ms ajoutés à l'heure réelle
}

const DEFAULT_STATE: DevState = {
  rubies: null,
  owned: [],
  unlocked: false,
  clockOffset: null,
}

function clampRubies(value: number): number {
  return Math.min(MAX_DEV_RUBIES, Math.max(0, Math.trunc(value)))
}

function readState(): DevState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_STATE }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_STATE }
    const value = parsed as Partial<DevState>
    return {
      rubies:
        typeof value.rubies === "number" && Number.isFinite(value.rubies)
          ? clampRubies(value.rubies)
          : null,
      owned: Array.isArray(value.owned)
        ? [
            ...new Set(
              value.owned.filter((id): id is string => typeof id === "string")
            ),
          ]
        : [],
      unlocked: value.unlocked === true,
      clockOffset:
        typeof value.clockOffset === "number" &&
        Number.isFinite(value.clockOffset)
          ? value.clockOffset
          : null,
    }
  } catch {
    return { ...DEFAULT_STATE }
  }
}

interface DevStore {
  state: DevState
  listeners: Set<() => void>
  nativeNow: () => number
  patched: boolean
}

// Le store vit sur globalThis pour survivre au HMR : le proxy de Date garde
// ainsi une seule horloge native et un seul décalage.
const host = globalThis as typeof globalThis & {
  __scolupDev?: DevStore
}
const store: DevStore =
  host.__scolupDev ??
  (host.__scolupDev = {
    state: import.meta.env.DEV ? readState() : { ...DEFAULT_STATE },
    listeners: new Set(),
    nativeNow: Date.now.bind(Date),
    patched: false,
  })

export function getDevState(): DevState {
  return store.state
}

export function subscribeDev(listener: () => void): () => void {
  store.listeners.add(listener)
  return () => store.listeners.delete(listener)
}

export function setDevState(patch: Partial<DevState>): void {
  if (!import.meta.env.DEV) return
  const next = { ...store.state, ...patch }
  if (next.rubies !== null) next.rubies = clampRubies(next.rubies)
  if (next.clockOffset !== null && !Number.isFinite(next.clockOffset)) {
    next.clockOffset = null
  }
  store.state = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Sans localStorage, les valeurs restent en mémoire pour la session.
  }
  for (const listener of store.listeners) listener()
}

export function resetDevState(): void {
  setDevState({ ...DEFAULT_STATE })
}

// Heure réelle, insensible à l'horloge simulée : les horodatages de
// synchronisation doivent rester comparables à ceux des autres appareils.
export function realNow(): number {
  return store.nativeNow()
}

// Décale tous les `new Date()` / `Date.now()` de l'app en dev, pour vivre à la
// date choisie (fenêtres de la boutique, calendrier de l'avent, semaines de
// quêtes...). Les dates construites avec des arguments restent exactes.
export function installDevClock(): void {
  if (!import.meta.env.DEV || store.patched) return
  store.patched = true
  const NativeDate = Date
  const offset = () => store.state.clockOffset ?? 0
  const shifted = () => store.nativeNow() + offset()

  globalThis.Date = new Proxy(NativeDate, {
    construct(target, args, newTarget) {
      return Reflect.construct(
        target,
        args.length === 0 ? [shifted()] : args,
        newTarget
      )
    },
    apply() {
      return new NativeDate(shifted()).toString()
    },
    get(target, property, receiver) {
      if (property === "now") return shifted
      return Reflect.get(target, property, receiver)
    },
  }) as DateConstructor
}
