import { pickDifferent } from "@/features/shop/vaultLines"

// José’s lines for the advent calendar, kept here to rewrite them without
// touching the interface. Same voice as vaultLines.ts: short, half-spoken.

const GREETINGS = [
  "Une case par jour, pas une de plus. Je ne triche pas, et toi non plus.",
  "Décembre me rend généreux. Approche.",
  "Le coffre est plein de surprises. Elles sortent une à une.",
]

const TODAY = [
  "La case du jour t’attend. Je l’ai gardée au chaud.",
  "Psst… il y a quelque chose derrière le numéro d’aujourd’hui.",
]

const DONE_TODAY = [
  "Tu as ouvert la case du jour. Reviens demain, je ne bouge pas.",
  "Rien de plus pour aujourd’hui. À demain !",
]

const DAY_24 = [
  "Tu as empoché beaucoup de rubis ce mois-ci... Vas-tu les dépenser tout de suite, ou les économiser pour de futurs arrivages ?",
]

const LOCKED = [
  "Pas si vite ! Cette case n’est pas encore à toi.",
  "Patience. Même moi, je ne peux pas avancer le calendrier.",
  "Chaque chose en son temps. Reviens le jour venu.",
]

const TEASE = [
  "Ça chatouille ! Mais tu vas devoir viser une case.",
  "Hé ! Les cases, pas le cadenas.",
  "Je suis gardien, pas bouton. Enfin… un peu des deux.",
]

const ERROR = ["Le coffre est coincé… réessaie dans un instant."]

export const adventGreeting = (previous: string) =>
  pickDifferent(GREETINGS, previous)
export const todayLine = (previous: string) => pickDifferent(TODAY, previous)
export const doneTodayLine = (previous: string) =>
  pickDifferent(DONE_TODAY, previous)
// Once the 24th is here, José wonders what the student will do with the haul.
export const day24Line = () => pickDifferent(DAY_24, "")
export const lockedLine = (previous: string) => pickDifferent(LOCKED, previous)
export const teaseLine = (previous: string) => pickDifferent(TEASE, previous)
export const adventErrorLine = (previous: string) =>
  pickDifferent(ERROR, previous)

// A missed door: José names the price before opening.
export function lateLine(fee: number): string {
  return `Cette case est restée fermée. Je veux bien l’ouvrir… contre <strong>${fee} rubis</strong>.`
}
