import { useEffect, useState, useSyncExternalStore } from "react"
import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { clampRubies, MAX_RUBIES } from "@/features/shop/wallet"
import { useRubies } from "@/features/shop/useRubies"
import {
  getDevState,
  realNow,
  resetDevState,
  setDevState,
  subscribeDev,
} from "@/services/dev"
import { triggerHapticLight } from "@/services/haptics"

function toInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatDateTime(date: Date): string {
  return date.toLocaleString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

// Outils réservés au développement (`import.meta.env.DEV`) : solde de rubis,
// horloge de l'app et déblocage de la boutique. Rien n'est synchronisé.
export function DevSettings() {
  const dev = useSyncExternalStore(subscribeDev, getDevState, getDevState)
  const rubies = useRubies()
  const [amount, setAmount] = useState(() =>
    dev.rubies === null ? "" : String(dev.rubies)
  )
  const [when, setWhen] = useState(() => toInputValue(new Date()))
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    setAmount(dev.rubies === null ? "" : String(dev.rubies))
  }, [dev.rubies])

  // L'heure affichée suit l'horloge simulée : on remet l'entrée à jour quand
  // le décalage change, sans écraser la saisie entre deux applications.
  useEffect(() => {
    setNow(new Date())
    setWhen(toInputValue(new Date()))
  }, [dev.clockOffset])

  const applyAmount = () => {
    const value = Number(amount)
    if (!Number.isFinite(value)) return
    setDevState({ rubies: clampRubies(value) })
    triggerHapticLight()
  }

  const applyDate = () => {
    const target = new Date(when)
    if (Number.isNaN(target.getTime())) return
    setDevState({ clockOffset: target.getTime() - realNow() })
    triggerHapticLight()
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="px-1 text-sm text-muted-foreground">
        Outils de développement
      </p>

      <div className="flex flex-col gap-5 rounded-3xl border border-border/70 bg-card px-4 py-5">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-card-foreground">
            Rubis
          </span>
          <span className="text-xs text-muted-foreground">
            Solde affiché : {rubies.toLocaleString("fr-FR")}
            {dev.rubies !== null && " (simulé)"}
          </span>
          <div className="flex gap-2">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_RUBIES}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Montant"
              aria-label="Montant de rubis simulé"
              className="min-h-11"
            />
            <Button
              variant="secondary"
              className="min-h-11 shrink-0"
              onClick={applyAmount}
            >
              Appliquer
            </Button>
          </div>
          <Button
            variant="ghost"
            className="self-start"
            disabled={dev.rubies === null}
            onClick={() => setDevState({ rubies: null })}
          >
            Revenir au solde réel
          </Button>
        </div>

        <div className="h-px bg-border/60" />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-card-foreground">
            Date et heure
          </span>
          <span className="text-xs text-muted-foreground">
            Heure de l'app : {formatDateTime(now)}
            {dev.clockOffset !== null && " (simulée)"}
          </span>
          <Input
            type="datetime-local"
            value={when}
            onChange={(event) => setWhen(event.target.value)}
            aria-label="Date et heure simulées"
            className="min-h-11"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={applyDate}
            >
              Appliquer
            </Button>
            <Button
              variant="ghost"
              className="min-h-11"
              disabled={dev.clockOffset === null}
              onClick={() => setDevState({ clockOffset: null })}
            >
              Temps réel
            </Button>
          </div>
        </div>

        <div className="h-px bg-border/60" />

        <div className="flex min-h-11 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-card-foreground">
              Débloquer tous les articles
            </span>
            <span className="text-xs text-muted-foreground">
              Couleurs, thèmes et articles secrets, sans achat.
            </span>
          </div>
          <SwitchPrimitive.Root
            checked={dev.unlocked}
            onCheckedChange={(checked) => {
              setDevState({ unlocked: checked })
              triggerHapticLight()
            }}
            aria-label="Débloquer tous les articles"
            className="flex h-7 w-12 shrink-0 press-sm cursor-pointer items-center rounded-full bg-muted p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none data-checked:bg-primary"
          >
            <SwitchPrimitive.Thumb className="size-6 rounded-full bg-card shadow-sm transition-transform duration-200 ease-(--ease-spring) motion-reduce:transition-none data-checked:translate-x-5" />
          </SwitchPrimitive.Root>
        </div>
      </div>

      <Button variant="outline" className="self-start" onClick={resetDevState}>
        Réinitialiser les outils
      </Button>
      <p className="px-1 text-xs text-muted-foreground">
        Local uniquement : ces valeurs ne sont jamais enregistrées dans la
        synchronisation cloud.
      </p>
    </div>
  )
}
