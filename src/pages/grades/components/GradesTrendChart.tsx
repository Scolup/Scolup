// Chargé à la demande par les deux seuls consommateurs (GradesWidget et
// AverageCard, via React.lazy) : recharts n'entre pas dans le bundle initial.
// react-doctor-disable-next-line react-doctor/prefer-dynamic-import
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { memo, useId, useRef, useState } from "react"
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"
import type { TrendPoint } from "@/features/grades/types"
import {
  SCOLUP_LOGO_PATH,
  SCOLUP_LOGO_TRANSFORM,
} from "@/features/shop/decoThemes"
import { triggerHapticLight } from "@/services/haptics"

const trendChartConfig = {
  average: { label: "Moyenne", color: "var(--primary)" },
} satisfies ChartConfig

const SUPPRESS_MS = 250

// Mémoïsé : le parent se re-rend à chaque point survolé (la moyenne affichée
// change), le graphe lui-même n'a pas à être recalculé pour autant.
export const GradesTrendChart = memo(function GradesTrendChart({
  trend,
  domain,
  interactive = true,
  scolupPattern = false,
  onFocus,
  onDayFocus,
  className,
  label = "Moyenne",
  daily = false,
}: {
  trend: (Pick<TrendPoint, "average"> & { time?: number })[]
  domain: [number, number]
  interactive?: boolean
  // Evomoyenne theme: the area is filled with a tiled Scolup logo instead of
  // a flat tint.
  scolupPattern?: boolean
  onFocus?: (average: number | null) => void
  onDayFocus?: (point: { time: number; average: number } | null) => void
  className?: string
  label?: string
  daily?: boolean
}) {
  const patternId = `scolup-${useId().replace(/:/g, "")}`
  // Dernier cran survolé : le graphe se touche, chaque point traversé
  // émet une micro-vibration.
  const lastActive = useRef<number | string | null>(null)
  // Visibilité du point pilotée par NOUS (`activeDot` ci-dessous), pas par
  // l'état interne recharts — qui ne s'efface que sur un vrai `mouseleave`,
  // jamais émis au relâcher tactile.
  const [isFocused, setIsFocused] = useState(false)
  // Anti-écho : après un relâcher, le navigateur rejoue un `mousemove`
  // émulé (parfois différé d'une frame) qui rallumerait le focus. On
  // l'ignore pendant une courte fenêtre.
  const suppressUntil = useRef(0)

  // Pas de carte tooltip ici : seul le point de focus marque la position,
  // la moyenne survolée remonte via `onFocus` vers la carte moyenne.
  const resetFocus = () => {
    lastActive.current = null
    setIsFocused(false)
    onFocus?.(null)
    onDayFocus?.(null)
  }

  const clearFocus = () => {
    resetFocus()
    suppressUntil.current = Date.now() + SUPPRESS_MS
  }

  // Souris ET tactile : sur mobile, le drag n'émet jamais de mousemove
  // (seul le tap produit des événements souris émulés), il faut écouter
  // le touchmove sous peine de devoir cliquer chaque point.
  const handleActive = (
    state: {
      activeTooltipIndex?: number | string | null
      isTooltipActive?: boolean
    } | null
  ) => {
    if (Date.now() < suppressUntil.current) return
    // Hors de la zone de tracé, recharts garde le dernier index en mémoire :
    // `isTooltipActive` seul indique si le pointeur est vraiment sur le graphe.
    if (!state?.isTooltipActive) {
      if (lastActive.current !== null) resetFocus()
      return
    }
    const index = state.activeTooltipIndex
    if (index == null || index === lastActive.current) {
      return
    }
    lastActive.current = index
    triggerHapticLight()
    setIsFocused(true)
    // recharts v3 envoie l'index en string ("5") : on le convertit, sinon
    // `trend[index]` rate et le point survolé ne remonte jamais.
    const at = typeof index === "number" ? index : Number.parseInt(index, 10)
    const point = Number.isInteger(at) ? trend[at] : undefined
    onFocus?.(point?.average ?? null)
    onDayFocus?.(
      point?.time !== undefined && point.average !== null
        ? { time: point.time, average: point.average }
        : null
    )
  }

  return (
    <ChartContainer
      config={
        label === "Moyenne"
          ? trendChartConfig
          : { average: { ...trendChartConfig.average, label } }
      }
      className={className ?? "h-[140px] w-full md:h-[220px]"}
    >
      <AreaChart
        accessibilityLayer={interactive}
        data={trend}
        margin={{ top: 8, right: 8, bottom: 8, left: -24 }}
        onMouseMove={interactive ? handleActive : undefined}
        onTouchMove={interactive ? handleActive : undefined}
        onMouseLeave={interactive ? clearFocus : undefined}
        // Sur mobile la sélection reste collée au relâcher : on défocus
        // explicitement, au cas où le mouseleave
        // synthétique ne suivrait pas.
        onMouseUp={interactive ? clearFocus : undefined}
        onTouchEnd={interactive ? clearFocus : undefined}
      >
        <CartesianGrid vertical={false} />
        {daily && (
          <XAxis
            hide
            type="number"
            domain={["dataMin", "dataMax"]}
            dataKey="time"
          />
        )}
        <YAxis hide domain={domain} />
        {scolupPattern && (
          <defs>
            <pattern
              id={patternId}
              width="44"
              height="44"
              patternUnits="userSpaceOnUse"
            >
              <rect
                width="44"
                height="44"
                fill="var(--color-average)"
                opacity="0.08"
              />
              <path
                d={SCOLUP_LOGO_PATH}
                transform={`translate(10 10) ${SCOLUP_LOGO_TRANSFORM}`}
                fill="var(--color-average)"
                opacity="0.26"
              />
            </pattern>
          </defs>
        )}
        {interactive && <ChartTooltip cursor={false} content={() => null} />}
        <Area
          dataKey="average"
          type={daily ? "stepAfter" : "monotone"}
          fill={scolupPattern ? `url(#${patternId})` : "var(--color-average)"}
          fillOpacity={scolupPattern ? 1 : 0.25}
          stroke="var(--color-average)"
          strokeWidth={2}
          dot={false}
          activeDot={isFocused}
          animationDuration={450}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ChartContainer>
  )
})
