import { useCallback, useEffect } from "react"
import { ld } from "@/services/litedirecte"
import { requestSync } from "@/services/cloudSync"
import { realNow } from "@/services/dev"

// Seuil minimal entre deux rafraîchissements pour éviter les tempêtes.
const REFRESH_MIN_MS = 60_000

let lastAttempt = 0

function shouldRefresh(): boolean {
  const now = realNow()
  if (now - lastAttempt < REFRESH_MIN_MS) return false
  try {
    const lastSync = ld.sync.getState().lastSync
    if (lastSync && now - lastSync < REFRESH_MIN_MS) return false
  } catch {
    // État de synchronisation illisible : on rafraîchit quand même.
  }
  lastAttempt = now
  return true
}

// Refetch doux des ressources visibles, sans recharger la page. Utilise le
// poll Litedirecte existant (`getAll`) : aucune nouvelle requête ajoutée,
// aucune logique de cache modifiée. Les écrans montés se mettent à jour via
// `useLiveRefresh`.
export function refreshVisibleResources(): void {
  if (!shouldRefresh()) return
  try {
    if (ld.sync.getState().state === "auth-required") return
  } catch {
    // ignore
  }
  void ld.getAll().catch(() => {})
  requestSync()
}

export function useForegroundRefresh(): () => void {
  const refresh = useCallback(() => {
    refreshVisibleResources()
  }, [])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshVisibleResources()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [])

  return refresh
}
