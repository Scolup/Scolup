import { useEffect } from "react"
import { childView } from "@/features/family/childView"
import { track } from "@/features/quests/service"
import { useHomeworkPage } from "./hooks/useHomeworkPage"
import { HomeworkDrawer } from "./components/HomeworkDrawer"
import { HomeworkList } from "./components/HomeworkList"
import { AppToast } from "@/components/AppToast"

export function Homework() {
  const page = useHomeworkPage()
  const childId = childView.use()
  const readOnly = childId !== undefined
  const available = !page.loading && !page.error
  useEffect(() => {
    if (available && childId !== undefined)
      void track("family-homework", String(childId))
  }, [available, childId])
  const actionError = page.toggleError ?? page.comment.error
  const dismissActionError = () => {
    page.dismissToggleError(null)
    page.comment.clearError()
  }

  return (
    <div className="relative isolate flex w-full flex-col gap-0">
      <AppToast message={actionError} onClose={dismissActionError} />

      <HomeworkList
        groups={page.groups}
        loading={page.loading}
        error={page.error}
        onRetry={page.retry}
        pending={page.togglePending}
        onToggle={readOnly ? undefined : page.toggle}
        onSelect={page.detail.selectAssignment}
      />

      <HomeworkDrawer
        assignment={page.detail.selected}
        detail={page.detail.detail}
        loading={page.detail.detailLoading}
        error={page.detail.detailError}
        onRetry={page.detail.retryDetail}
        pending={
          page.detail.selected
            ? page.togglePending.has(page.detail.selected.key)
            : false
        }
        onToggle={readOnly ? undefined : page.toggle}
        comment={readOnly ? undefined : page.comment}
        onClose={page.detail.closeDetail}
      />
    </div>
  )
}
