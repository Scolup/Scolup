import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar"
import { initialsFromName } from "@/lib/utils"

export function ProfileAvatar({
  name,
  photo,
  className,
}: {
  name: string
  photo?: string
  className?: string
}) {
  const url = photo?.startsWith("//") ? `https:${photo}` : photo
  return (
    <Avatar className={className}>
      {url && /^https:\/\/[^/]*\.ecoledirecte\.com\//i.test(url) && (
        <AvatarImage src={url} alt="" referrerPolicy="no-referrer" />
      )}
      <AvatarFallback>{name ? initialsFromName(name) : "?"}</AvatarFallback>
    </Avatar>
  )
}
