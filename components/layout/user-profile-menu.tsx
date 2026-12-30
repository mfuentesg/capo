"use client"

import { Button } from "@/components/ui/button"
import { useTranslation } from "@/hooks/use-translation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useHydrated } from "@/hooks/use-hydrated"
import { CircleUserRound, Mail } from "lucide-react"
import { usePendingInvitations } from "@/features/teams/lite"
import { useUser } from "@/features/auth"
import { UserProfileHeader } from "@/components/layout/user-profile-header"
import { ProfileMenuActions } from "@/components/layout/profile-menu-actions"
import { createOverlayIds } from "@/lib/ui/stable-overlay-ids"

export function UserProfileMenu() {
  const { t } = useTranslation()
  const { data: user } = useUser()
  const { data: pending = [] } = usePendingInvitations()
  const invitations = useHydrated() ? pending : []
  const menuIds = createOverlayIds("user-profile-menu")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="relative h-9 w-9 rounded-full select-none"
          id={menuIds.triggerId}
          aria-controls={menuIds.contentId}
          aria-label={t.common.userMenu}
        >
          <Avatar className="h-9 w-9 ring-2 ring-background transition-shadow">
            <AvatarImage src={user?.avatarUrl} alt={user?.displayName || "You"} />
            <AvatarFallback className="bg-primary/10">
              <CircleUserRound className="h-5 w-5 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>
          {invitations.length > 0 && (
            <span
              className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background"
              aria-hidden
            />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-72"
        id={menuIds.contentId}
        aria-labelledby={menuIds.triggerId}
      >
        <UserProfileHeader />
        {invitations.length > 0 && (
          <DropdownMenuItem asChild>
            <Link href="/dashboard/invitations" className="font-medium">
              <Mail className="h-4 w-4" />
              {t.invitations.pendingBanner.replace("{count}", String(invitations.length))}
            </Link>
          </DropdownMenuItem>
        )}
        <ProfileMenuActions />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
