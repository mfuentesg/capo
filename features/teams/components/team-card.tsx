"use client"

import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Trash2 } from "lucide-react"
import { useDeleteTeam, useUpdateTeam } from "@/features/teams"
import { useAppContext } from "@/features/app-context"
import { useUser } from "@/features/auth"
import { useTranslation } from "@/hooks/use-translation"
import type { TeamWithMemberCount } from "@/features/teams"
import { TeamIcon, IconPicker } from "@/components/ui/icon-picker"
import { RoleBadge } from "./role-badge"

interface TeamCardProps {
  team: TeamWithMemberCount
  memberCount?: number
}

export function TeamCard({ team, memberCount = 1 }: TeamCardProps) {
  const { context, switchToPersonal } = useAppContext()
  const { data: user } = useUser()
  const { t } = useTranslation()
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingIcon, setEditingIcon] = useState(team.icon || "")

  const onTeamActionSuccess = (teamId: string) => {
    if (context?.type === "team" && context.teamId === teamId) {
      switchToPersonal()
    }
  }

  const deleteTeamMutation = useDeleteTeam({ onSuccess: onTeamActionSuccess })
  const updateTeamMutation = useUpdateTeam()

  const isCurrentTeam = context?.type === "team" && context.teamId === team.id
  const isOwner = user?.id === team.created_by
  const isOnlyMember = memberCount <= 1

  const handleIconChange = (newIcon: string) => {
    setEditingIcon(newIcon)
    updateTeamMutation.mutate({ teamId: team.id, updates: { icon: newIcon } })
  }

  return (
    <li className="relative -mx-3 flex items-start gap-3 rounded-xl px-3 py-4 transition-colors hover:bg-foreground/6 sm:gap-5">
      {isOwner ? (
        <IconPicker
          value={editingIcon}
          onChange={handleIconChange}
          iconClassName="size-6 sm:size-7"
          triggerClassName="relative z-10 -mt-1 size-10 shrink-0 sm:mt-0 rounded-lg border-0 bg-transparent p-0 text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
          idBase={`team-card-${team.id}-icon-picker`}
        />
      ) : (
        <Avatar className="-mt-1 size-10 rounded-lg sm:mt-0">
          {team.avatar_url && <AvatarImage src={team.avatar_url} alt="" />}
          <AvatarFallback className="rounded-lg bg-transparent text-muted-foreground">
            <TeamIcon icon={editingIcon} className="size-6 sm:size-7" />
          </AvatarFallback>
        </Avatar>
      )}

      <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[minmax(0,1fr)_9rem_7rem] sm:items-baseline sm:gap-x-4">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="min-w-0 text-2xl font-bold tracking-tight wrap-anywhere sm:text-4xl">
            {/* The stretched pseudo-element makes the whole row the link's target */}
            <Link
              href={`/dashboard/teams/${team.id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {team.name}
            </Link>
          </h2>
          {isCurrentTeam && (
            <span className="text-sm font-medium text-primary">{t.teams.active}</span>
          )}
          {team.is_public && (
            <span className="text-sm text-muted-foreground">{t.teams.publicTeam}</span>
          )}
        </div>
        {/* One line under the name on phones, aligned columns from sm up */}
        <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted-foreground sm:contents">
          <span>{team.role && <RoleBadge role={team.role} />}</span>
          <span className="tabular-nums">
            {(memberCount === 1 ? t.teams.memberCountOne : t.teams.memberCountOther).replace(
              "{count}",
              String(memberCount)
            )}
          </span>
        </div>
      </div>

      <div className="relative z-10 shrink-0 empty:hidden sm:w-10 sm:empty:block">
        {isOwner && isOnlyMember && (
          <Button
            variant="ghost"
            size="icon-lg"
            onClick={() => setIsDeleteDialogOpen(true)}
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10"
            title={t.teams.deleteTeam}
            aria-label={t.teams.deleteTeam}
          >
            <Trash2 />
          </Button>
        )}
      </div>

      {/* Delete Team Dialog (for owners with no other members) */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="border-0">
          <DialogHeader>
            <DialogTitle>{t.teams.deleteTeamConfirmTitle}</DialogTitle>
            <DialogDescription>
              {t.teams.deleteTeamConfirmDescription.replace("{name}", team.name)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={deleteTeamMutation.isPending}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() =>
                deleteTeamMutation.mutate(team.id, {
                  onSuccess: () => setIsDeleteDialogOpen(false)
                })
              }
              disabled={deleteTeamMutation.isPending}
            >
              {t.teams.deleteTeam}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  )
}
