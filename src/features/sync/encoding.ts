// Encodage du contenu des fichiers de synchronisation. Les fichiers restent
// du texte brut pour l'API cloud EcoleDirecte ; base64 évite les soucis de
// retours à la ligne ou de caractères spéciaux selon les clients.
//
// UTF-8 explicite : les noms de matières peuvent contenir des accents ou des
// caractères hors Latin-1, que `btoa` refuse sur une chaîne Unicode.
// `decodeSyncText` accepte aussi les anciens fichiers écrits en Latin-1.

export function encodeSyncText(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

// Les anciennes versions de l'app décodent avec `atob` puis lisent la chaîne
// telle quelle (Latin-1). On échappe donc les caractères hors Latin-1 en JSON
// pour rester lisible par elles, sans jamais changer d'encodage en chemin.
export function encodeLegacySyncText(text: string): string {
  let latin1 = ""
  // Unité par unité : une paire surrogate est échappée en deux `\uXXXX`, que
  // JSON.parse recolle. Tout le reste hors Latin-1 l'est aussi, donc btoa ne
  // reçoit que des caractères qu'il accepte.
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    latin1 +=
      code <= 0xff ? text[i] : `\\u${code.toString(16).padStart(4, "0")}`
  }
  return btoa(latin1)
}

function decodeBase64(text: string): string | null {
  try {
    return atob(text)
  } catch {
    return null
  }
}

export function decodeSyncText(text: string): string {
  const trimmed = text.trim()
  if (!trimmed.startsWith("{")) {
    const binary = decodeBase64(trimmed)
    if (binary === null) return text
    try {
      // Nouveaux fichiers v2 : UTF-8 explicite.
      return new TextDecoder("utf-8", { fatal: true }).decode(
        Uint8Array.from(binary, (char) => char.charCodeAt(0))
      )
    } catch {
      // Ancien encodage Latin-1.
      return binary
    }
  }
  // JSON brut : d'anciens fichiers ont pu être écrits directement.
  return text
}

// L'ancien format est toujours du Latin-1 : `btoa` échouait au-delà, donc un
// tel fichier n'a jamais pu être écrit. Le décoder en UTF-8 transformerait par
// erreur certaines suites d'octets Latin-1 valides en un autre caractère.
export function decodeLegacySyncText(text: string): string {
  const trimmed = text.trim()
  if (trimmed.startsWith("{")) return text
  return decodeBase64(trimmed) ?? text
}
