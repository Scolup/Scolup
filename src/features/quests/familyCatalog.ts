import type { QuestDef } from "./types"

export const FAMILY_QUESTS: QuestDef[] = [
  {
    id: "family-mail",
    title: "En contact",
    description: "Ouvre un message de l’école.",
    event: "family-message",
    reward: 10,
    period: "weekly",
  },
  {
    id: "family-finances",
    title: "Comptes à jour",
    description: "Consulte la situation financière.",
    event: "family-finance",
    reward: 10,
    period: "weekly",
  },
  {
    id: "family-files",
    title: "Papiers en ordre",
    description: "Consulte les documents de la famille.",
    event: "family-document",
    reward: 10,
    period: "weekly",
  },
  {
    id: "family-invoice",
    title: "Facture retrouvée",
    description: "Télécharge une facture.",
    event: "family-invoice",
    reward: 10,
    period: "weekly",
  },
  {
    id: "family-child",
    title: "À leurs côtés",
    description: "Ouvre l’espace d’un enfant.",
    event: "family-child",
    reward: 10,
    period: "weekly",
  },
  {
    id: "family-homework",
    title: "Un œil sur les devoirs",
    description: "Consulte les devoirs d’un enfant.",
    event: "family-homework",
    reward: 10,
    period: "weekly",
  },
]
