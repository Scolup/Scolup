import { seedColor, isSubjectColor } from "./colors"
import { childView } from "@/features/family/childView"
import { readFamilyPreference } from "@/features/family/preferences"
import { findSubject, defaultSubjectCoef, subjectId } from "./names"
import { useSubjects, currentSubjects } from "./store"

export function resolveSubjectColor(code?: string, name?: string): string {
  if (childView.get() !== undefined)
    return seedColor(name?.trim() || code?.trim() || "?")
  const list = currentSubjects()
  const found = findSubject(list, code, name)
  if (found) {
    if (found.customColor && isSubjectColor(found.customColor))
      return found.customColor
    return seedColor(found.name)
  }
  return seedColor(name?.trim() || code?.trim() || "?")
}

export function resolveSubjectName(code?: string, name?: string): string {
  const childId = childView.get()
  if (childId !== undefined) {
    return (
      readFamilyPreference(childId, `subject:${subjectId(code, name)}`) ||
      name?.trim() ||
      code?.trim() ||
      "Sans matière"
    )
  }
  const list = currentSubjects()
  const found = findSubject(list, code, name)
  if (found?.customName?.trim()) return found.customName.trim()
  if (name?.trim()) return name.trim()
  if (found) return found.name
  return code?.trim() || "Sans matière"
}

export function resolveSubjectCoef(code?: string, name?: string): number {
  if (childView.get() !== undefined) return defaultSubjectCoef(name ?? "")
  const found = findSubject(currentSubjects(), code, name)
  const coef = found?.coef
  if (typeof coef === "number" && Number.isFinite(coef) && coef > 0) {
    return Math.min(15, Math.max(1, Math.trunc(coef)))
  }
  return defaultSubjectCoef(found?.name ?? name ?? "")
}

export function useSubjectDisplay(
  code?: string,
  name?: string
): { display: string; color: string } {
  useSubjects()
  return {
    display: resolveSubjectName(code, name),
    color: resolveSubjectColor(code, name),
  }
}
