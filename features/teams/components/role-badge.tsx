import { Badge } from "@/components/ui/badge"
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
  showLabel?: boolean
  variant?: "default" | "secondary" | "outline" | "destructive"
}

export function RoleBadge({
  role,
  className,
  showLabel = true,
  variant = "outline"
}: RoleBadgeProps) {
  const Icon = ROLE_ICONS[role]
  const { t } = useTranslation()

  return (
    <Badge variant={variant} className={cn("gap-1", className)}>
      <Icon className="h-3 w-3" />
      {showLabel ? roleLabel(t, role) : null}
    </Badge>
  )
}
