import { ld } from "@/services/litedirecte"

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function text(...values: unknown[]): string {
  return (
    values
      .find(
        (value): value is string =>
          typeof value === "string" && value.trim().length > 0
      )
      ?.trim() ?? ""
  )
}

export async function fetchFamilyInfo(force: boolean) {
  const account = ld.auth.getAccount()
  const details = asRecord(await ld.settings.getFamilyContactDetails({ force }))
  const contact = asRecord(details.coordonnees)
  const name = [account?.prenom, account?.nom].filter(Boolean).join(" ")
  return {
    name,
    photo: text(account?.photo, account?.profile?.photo),
    fields: [
      {
        label: "Adresse e-mail",
        value: text(
          details.email,
          details.mail,
          contact.email,
          contact.mail,
          account?.email
        ),
      },
      {
        label: "Téléphone",
        value: text(
          details.portable,
          details.telephone,
          contact.portable,
          contact.telephone
        ),
      },
      {
        label: "Adresse",
        value: [
          text(details.adresse, contact.adresse),
          text(details.codePostal, contact.codePostal),
          text(details.ville, contact.ville),
        ]
          .filter(Boolean)
          .join(" "),
      },
      {
        label: "Profession",
        value: text(
          details.profession,
          details.libelleProfession,
          contact.profession,
          contact.libelleProfession
        ),
      },
      {
        label: "Téléphone fixe",
        value: text(
          details.telephoneFixe,
          details.telDomicile,
          contact.telephoneFixe
        ),
      },
      {
        label: "Téléphone professionnel",
        value: text(
          details.telephoneTravail,
          details.telEmployeur,
          contact.telephoneTravail
        ),
      },
    ],
  }
}
