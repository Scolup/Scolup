import { useState } from "react"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAsync } from "@/hooks/useAsync"
import { fetchDisciplineSubjects } from "@/features/subjects/disciplines"
import { subjectId } from "@/features/subjects/names"
import {
  familyPreferencesChanged,
  readFamilyPreference,
  saveFamilyPreference,
} from "@/features/family/preferences"
import { ld } from "@/services/litedirecte"
import { LoadError } from "@/components/LoadError"

const methods = [
  { value: "subject", label: "Par matière" },
  { value: "weighted", label: "Pondérée" },
  { value: "median", label: "Médiane" },
]

function ChildPreferences({
  id,
  section,
}: {
  id: number
  section: "grades" | "subjects"
}) {
  const [revision, retry] = useState(0)
  familyPreferencesChanged.use()
  const subjects = useAsync(
    () =>
      section === "subjects"
        ? fetchDisciplineSubjects(id)
        : Promise.resolve([]),
    [id, section, revision]
  )
  if (section === "grades") {
    return (
      <label className="flex flex-col gap-2 text-sm font-medium">
        Calcul de la moyenne
        <Select
          items={methods}
          value={readFamilyPreference(id, "average-method") || "subject"}
          onValueChange={(value) => {
            if (value) void saveFamilyPreference(id, "average-method", value)
          }}
        >
          <SelectTrigger
            aria-label="Calcul de la moyenne"
            className="min-h-11 w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {methods.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
    )
  }
  if (subjects.loading)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Chargement des matières…
      </p>
    )
  if (subjects.error)
    return (
      <LoadError
        message="Impossible de charger les matières."
        onRetry={() => retry(revision + 1)}
      />
    )
  if (!subjects.data?.length)
    return (
      <p className="text-sm text-muted-foreground">
        Aucune matière disponible.
      </p>
    )
  return (
    <div className="grid gap-3">
      {subjects.data.map((subject) => {
        const key = `subject:${subjectId(subject.code, subject.name)}`
        return (
          <label key={key} className="flex flex-col gap-1 text-sm font-medium">
            {subject.name}
            <Input
              className="min-h-11"
              placeholder={subject.name}
              maxLength={60}
              defaultValue={readFamilyPreference(id, key)}
              onBlur={(event) =>
                void saveFamilyPreference(id, key, event.currentTarget.value)
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur()
              }}
            />
          </label>
        )
      })}
    </div>
  )
}

export function FamilyPreferences({
  section,
}: {
  section: "grades" | "subjects"
}) {
  const children = ld.auth.getChildren()
  const [child, setChild] = useState(
    ld.auth.getActiveChild()?.id ?? children[0]?.id
  )
  const items = children.map((item) => ({
    value: item.id,
    label: [item.prenom, item.nom].filter(Boolean).join(" "),
  }))
  if (!items.length)
    return (
      <p className="text-sm text-muted-foreground">
        Aucun enfant rattaché à ce compte.
      </p>
    )
  return (
    <div className="flex flex-col gap-4">
      <Select
        items={items}
        value={child ?? null}
        onValueChange={(id) => {
          if (typeof id === "number") setChild(id)
        }}
      >
        <SelectTrigger
          aria-label="Choisir l’enfant"
          className="min-h-11 w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-sm text-muted-foreground">
        Ces réglages s’appliquent à l’affichage du parent.
      </p>
      {child !== undefined && (
        <ChildPreferences key={child} id={child} section={section} />
      )}
    </div>
  )
}
