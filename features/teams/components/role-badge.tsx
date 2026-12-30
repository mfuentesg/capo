import { cn } from "@/lib/utils"
import { useTranslation } from "@/hooks/use-translation"
import type { Translations } from "@/lib/i18n/translations"
import { ROLE_ICONS, type TeamRole } from "../constants"

export function roleLabel(t: Translations, role: TeamRole): string {
  return {
    owner: t.teams.roleOwner,
    admin: t.teams.roleAdmin,
    member: t.teams.roleMember,
    viewer: t.teams.roleViewer
  }[role]
}

interface RoleBadgeProps {
  role: TeamRole
  className?: string
}

/** A role as plain text with its icon: it describes a person, it is not a control. */
export function RoleBadge({ role, className }: RoleBadgeProps) {
  const Icon = ROLE_ICONS[role]
  const { t } = useTranslation()

  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1.5 whitespace-nowrap text-muted-foreground",
        className
      )}
    >
      <Icon className="size-3.5 shrink-0 self-center" aria-hidden />
      {roleLabel(t, role)}
    </span>
  )
}
