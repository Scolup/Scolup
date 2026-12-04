import { childView } from "./childView"
import { useAsync } from "@/hooks/useAsync"
import { listSyncFolder, readText } from "@/services/cloudTransport"
import { ld } from "@/services/litedirecte"
import { mergeStates, parseDoc, type SyncState } from "@/features/sync/document"
import { balanceOf, clampRubies } from "@/features/shop/wallet"
import { QUESTS } from "@/features/quests/catalog"
import { questPeriod } from "@/features/quests/period"
import { questView } from "@/features/quests/view"

export async function fetchChildSnapshot(childId: number) {
  const listing = await listSyncFolder(childId)
  const documents = await Promise.allSettled(
    (listing?.files ?? []).map(async (node) => {
      const text = await readText(node, true)
      const doc = parseDoc(text) ?? parseDoc(atob(text))
      return doc?.accountId === String(childId) ? doc : null
    })
  )
  const state = documents.reduce<SyncState | undefined>((combined, result) => {
    if (result.status !== "fulfilled" || !result.value) return combined
    return combined ? mergeStates(combined, result.value) : result.value
  }, undefined)
  if (!state) return null
  const now = new Date()
  const quests = QUESTS.filter(
    (quest) =>
      !quest.income &&
      (!quest.grades || state.settings.hideGradeQuests?.v !== true)
  )
    .map((quest) => ({
      ...quest,
      period: questPeriod(quest),
      ...questView(quest, state.quests.progress, now),
    }))
    .filter((quest) => quest.state !== "secret")
  return { childId, rubies: clampRubies(balanceOf(state.wallet)), quests }
}

export function useChildSnapshot() {
  const id = childView.use()
  const child =
    id === undefined
      ? undefined
      : ld.auth.getChildren().find((item) => item.id === id)
  const snapshot = useAsync(
    () => (id === undefined ? Promise.resolve(null) : fetchChildSnapshot(id)),
    [id]
  )
  return {
    ...snapshot,
    data: snapshot.data?.childId === id ? snapshot.data : undefined,
    name: child ? [child.prenom, child.nom].filter(Boolean).join(" ") : "",
  }
}
