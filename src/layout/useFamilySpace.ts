import { useState } from "react"
import { useAsync } from "@/hooks/useAsync"
import { errorMessage } from "@/services/errors"
import { triggerHapticLight } from "@/services/haptics"
import { ld } from "@/services/litedirecte"

export function useFamilySpace() {
  const { loading: loadingAccount } = useAsync(() => ld.auth.loadSession(), [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const family = ld.auth.isFamilyAccount()
  const childId = ld.auth.getActiveChild()?.id

  async function onSelect(id: number) {
    if (busy) return false
    if (id === childId) return true
    triggerHapticLight()
    setBusy(true)
    setError(null)
    try {
      await ld.auth.selectChild(id)
      return true
    } catch (error) {
      setError(errorMessage(error, "Impossible de changer d’enfant."))
      return false
    } finally {
      setBusy(false)
    }
  }

  return {
    loadingAccount,
    family,
    childId,
    selector: {
      children: ld.auth.getChildren(),
      childId,
      busy,
      error,
      onSelect,
    },
  }
}
