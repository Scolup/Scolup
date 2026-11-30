export type JoseMood =
  | "smile"
  | "surprised"
  | "proud"
  | "mischievous"
  | "relaxed"

type Line = { mood: JoseMood; text: string }

export const WELCOMES: readonly Line[] = [
  {
    mood: "smile",
    text: "Oh, te voilà ! Viens te réchauffer. J'ai caché les cadeaux autour du sapin.",
  },
  {
    mood: "surprised",
    text: "Ah ! J'ai cru que c'était encore le vent. Entre, je viens de remettre une bûche.",
  },
  {
    mood: "proud",
    text: "Bienvenue chez moi ! Pour une fois, j'ai terminé les paquets avant d'entamer le goûter.",
  },
  {
    mood: "relaxed",
    text: "Tu connais le chemin maintenant. Approche, on est bien mieux ici que dans la neige.",
  },
  {
    mood: "mischievous",
    text: "Rebonjour ! Regarde au pied du sapin. J’y ai laissé les paquets qui t’attendent.",
  },
]

export const JOSE_LINES: readonly Line[] = [
  {
    mood: "mischievous",
    text: "J’ai emballé cinq cadeaux. Et seulement collé mes moufles au papier deux fois.",
  },
  {
    mood: "proud",
    text: "J’ai posé les paquets sous le sapin sans faire tomber une seule boule. J’appelle ça un miracle de Noël.",
  },
  {
    mood: "surprised",
    text: "Tu as entendu ? Ah, c'est juste le feu. J'ai cru qu'un paquet essayait de s'échapper.",
  },
  {
    mood: "relaxed",
    text: "Tu peux prendre ton temps. Moi, je reste là avec mon journal et mon chocolat chaud.",
  },
  {
    mood: "smile",
    text: "Touche le sapin pour te rapprocher. Les cadeaux sont tous à ses pieds.",
  },
]
