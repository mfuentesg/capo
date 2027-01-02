"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog"
import { UserPlus, MoreVertical, Trash2, Copy, RefreshCw } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"
import { InviteMemberDialog } from "./invite-member-dialog"
import {
  useRemoveTeamMember,
  useChangeTeamMemberRole,
  useCancelTeamInvitation,
  useResendTeamInvitation
} from "../hooks"
import {
  ALL_ROLES,
  getAvailableRolesForTarget,
  ROLE_HIERARCHY,
  ROLE_ICONS,
  ROLE_PERMISSIONS,
  type TeamRole
} from "../constants"
import { RoleBadge, roleLabel } from "./role-badge"
import type { Tables } from "@/lib/supabase/database.types"
import { cn, formatDate, getInitials } from "@/lib/utils"
import { createOverlayIds } from "@/lib/ui/stable-overlay-ids"
import { toast } from "sonner"

interface TeamMembersSectionProps {
  members: (Tables<"team_members"> & {
    user_full_name: string | null
    user_email: string | null
    user_avatar_url: string | null
  })[]
  invitations: Tables<"team_invitations">[]
  teamId: string
  currentUserId?: string
  currentUserRole?: Tables<"team_members">["role"]
}

/** Laid out like album credits: what people do on the left, who they are on the right. */
function RosterGroup({
  label,
  count,
  children
}: {
  label: string
  count?: number
  children: React.ReactNode
}) {
  return (
    <div className="gap-x-6 sm:grid sm:grid-cols-[12rem_minmax(0,1fr)]">
      <h3 className="mb-3 text-sm text-muted-foreground sm:mb-0 sm:pt-2">
        {label}
        {count !== undefined && <span className="tabular-nums"> ({count})</span>}
      </h3>
      <ul className="space-y-4">{children}</ul>
    </div>
  )
}

function InvitationRow({
  invitation,
  isExpired = false,
  children
}: {
  invitation: Tables<"team_invitations">
  isExpired?: boolean
  children: React.ReactNode
}) {
  const { t, locale } = useTranslation()
  return (
    <li className="flex min-h-10 items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className={cn("font-medium wrap-anywhere", isExpired && "text-muted-foreground")}>
          {invitation.email}
        </p>
        <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
          <RoleBadge role={invitation.role} />
          <span>
            {t.teams.invitedOn.replace("{date}", formatDate(invitation.created_at, locale))}
          </span>
        </p>
      </div>
      <div className="-mr-2.5 flex shrink-0 items-center">{children}</div>
    </li>
  )
}

export function TeamMembersSection({
  members,
  invitations,
  teamId,
  currentUserId,
  currentUserRole = "viewer"
}: TeamMembersSectionProps) {
  const { t, locale } = useTranslation()
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<(typeof members)[0] | null>(null)
  const [invitationToCancel, setInvitationToCancel] = useState<Tables<"team_invitations"> | null>(
    null
  )
  const [roleChangeInProgress, setRoleChangeInProgress] = useState<string | null>(null)
  const removeTeamMember = useRemoveTeamMember()
  const changeTeamMemberRole = useChangeTeamMemberRole()
  const cancelTeamInvitation = useCancelTeamInvitation()
  const resendTeamInvitation = useResendTeamInvitation()

  const handleRemoveMember = () => {
    if (!memberToRemove) return
    removeTeamMember.mutate(
      { teamId, userId: memberToRemove.user_id },
      {
        onSuccess: () => {
          setMemberToRemove(null)
        }
      }
    )
  }

  const handleChangeRole = (userId: string, newRole: Tables<"team_members">["role"]) => {
    setRoleChangeInProgress(userId)
    changeTeamMemberRole.mutate(
      { teamId, userId, newRole },
      {
        onSettled: () => {
          setRoleChangeInProgress(null)
        }
      }
    )
  }

  const handleCancelInvitation = () => {
    if (!invitationToCancel) return
    cancelTeamInvitation.mutate(
      { invitationId: invitationToCancel.id, teamId },
      {
        onSuccess: () => {
          setInvitationToCancel(null)
        }
      }
    )
  }

  const canManageTeamMembers = () => {
    return ROLE_PERMISSIONS[currentUserRole]?.canInvite
  }

  const canManageMember = (member: (typeof members)[0]) => {
    // Cannot manage yourself or the owner
    if (member.user_id === currentUserId || member.role === "owner") {
      return false
    }
    if (currentUserRole === "admin" && member.role === "admin") {
      return false
    }
    return currentUserRole === "owner" || currentUserRole === "admin"
  }

  const getAvailableRoles = (member: (typeof members)[0]) => {
    return getAvailableRolesForTarget(currentUserRole, member.role)
  }

  const getRoleMenuLabel = (member: (typeof members)[0]) => {
    const availableRoles = getAvailableRoles(member)
    const isOnlyDowngrade = availableRoles.every(
      (role) => ROLE_HIERARCHY[role] < ROLE_HIERARCHY[member.role]
    )
    return isOnlyDowngrade ? t.teams.downgrade : t.teams.changeRole
  }

  const handleCopyInvitationLink = (token: string) => {
    const url = `${window.location.origin}/teams/accept-invitation?token=${token}`
    navigator.clipboard.writeText(url).then(() => {
      toast.success(t.teams.invitationLinkCopied)
    })
  }

  const isExpired = (invitation: Tables<"team_invitations">) =>
    invitation.expires_at < new Date().toISOString()

  const pendingInvitations = invitations.filter((inv) => !isExpired(inv))
  const expiredInvitations = invitations.filter((inv) => isExpired(inv))

  // Invited people are not members yet
  const totalCount = members?.length || 0

  const getMemberName = (member: (typeof members)[0]) =>
    member.user_full_name || `${t.teams.user} ${member.user_id.slice(0, 8)}`

  const roleGroupLabels: Record<TeamRole, string> = {
    owner: t.teams.roleOwner,
    admin: t.teams.groupAdmins,
    member: t.teams.members,
    viewer: t.teams.groupViewers
  }
  const membersByRole = ALL_ROLES.map((role) => ({
    role,
    label: roleGroupLabels[role],
    people: members.filter((member) => member.role === role)
  })).filter(({ people }) => people.length > 0)

  return (
    <>
      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight">
            {t.teams.members}{" "}
            <span className="font-normal text-muted-foreground tabular-nums">{totalCount}</span>
          </h2>
          {canManageTeamMembers() && (
            <Button size="sm" className="rounded-full" onClick={() => setIsInviteDialogOpen(true)}>
              <UserPlus />
              {t.teams.addMember}
            </Button>
          )}
        </div>

        {members.length > 0 || invitations.length > 0 ? (
          <div className="mt-6 space-y-8">
            {membersByRole.map(({ role, label, people }) => (
              <RosterGroup key={role} label={label}>
                {people.map((member) => {
                  const availableRoles = getAvailableRoles(member)
                  const roleMenuIds = createOverlayIds(`team-member-role-${member.user_id}`)
                  const name = getMemberName(member)

                  return (
                    <li key={member.id} className="flex min-h-10 items-center gap-3">
                      <Avatar className="size-9">
                        {member.user_avatar_url && (
                          <AvatarImage src={member.user_avatar_url} alt="" />
                        )}
                        <AvatarFallback className="bg-foreground/8 text-xs font-medium text-foreground/80">
                          {getInitials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium wrap-anywhere">
                          {name}
                          {member.user_id === currentUserId && (
                            <span className="font-normal text-muted-foreground">
                              {" "}
                              ({t.teams.you})
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t.teams.joinedOn.replace("{date}", formatDate(member.joined_at, locale))}
                        </p>
                      </div>
                      {canManageMember(member) && availableRoles.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-lg"
                              className="-mr-2.5 text-muted-foreground"
                              disabled={roleChangeInProgress === member.user_id}
                              id={roleMenuIds.triggerId}
                              aria-controls={roleMenuIds.contentId}
                              aria-label={`${t.common.memberOptions}: ${name}`}
                            >
                              <MoreVertical />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-56"
                            id={roleMenuIds.contentId}
                            aria-labelledby={roleMenuIds.triggerId}
                          >
                            <DropdownMenuLabel>{getRoleMenuLabel(member)}</DropdownMenuLabel>
                            {availableRoles.map((availableRole) => {
                              const RoleIcon = ROLE_ICONS[availableRole]

                              return (
                                <DropdownMenuItem
                                  key={availableRole}
                                  onClick={() => handleChangeRole(member.user_id, availableRole)}
                                  disabled={roleChangeInProgress === member.user_id}
                                >
                                  <RoleIcon className="mr-2 h-4 w-4" />
                                  {roleLabel(t, availableRole)}
                                </DropdownMenuItem>
                              )
                            })}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setMemberToRemove(member)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              {t.teams.removeMember}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                      {canManageMember(member) && availableRoles.length === 0 && (
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          disabled
                          aria-label={t.common.memberOptions}
                        >
                          <MoreVertical />
                        </Button>
                      )}
                    </li>
                  )
                })}
              </RosterGroup>
            ))}

            {pendingInvitations.length > 0 && (
              <RosterGroup label={t.teams.pendingInvitations} count={pendingInvitations.length}>
                {pendingInvitations.map((invitation) => (
                  <InvitationRow key={invitation.id} invitation={invitation}>
                    <Button
                      variant="ghost"
                      size="icon-lg"
                      className="text-muted-foreground"
                      onClick={() => handleCopyInvitationLink(invitation.token)}
                      aria-label={`${t.teams.copyInvitationLink}: ${invitation.email}`}
                      title={t.teams.copyInvitationLink}
                    >
                      <Copy />
                    </Button>
                    {canManageTeamMembers() && (
                      <Button
                        variant="ghost"
                        size="icon-lg"
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10"
                        onClick={() => setInvitationToCancel(invitation)}
                        disabled={cancelTeamInvitation.isPending}
                        aria-label={`${t.teams.cancelInvitation}: ${invitation.email}`}
                        title={t.teams.cancelInvitation}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </InvitationRow>
                ))}
              </RosterGroup>
            )}

            {expiredInvitations.length > 0 && (
              <RosterGroup label={t.teams.expiredInvitations} count={expiredInvitations.length}>
                {expiredInvitations.map((invitation) => (
                  <InvitationRow key={invitation.id} invitation={invitation} isExpired>
                    {canManageTeamMembers() && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          resendTeamInvitation.mutate({
                            invitationId: invitation.id,
                            teamId,
                            email: invitation.email,
                            role: invitation.role
                          })
                        }
                        disabled={resendTeamInvitation.isPending}
                        aria-label={`${t.teams.resendInvitation}: ${invitation.email}`}
                      >
                        <RefreshCw />
                        {t.teams.resendInvitation}
                      </Button>
                    )}
                  </InvitationRow>
                ))}
              </RosterGroup>
            )}
          </div>
        ) : (
          <p className="mt-6 text-muted-foreground">{t.teams.noMembersYet}</p>
        )}
      </section>

      <InviteMemberDialog
        teamId={teamId}
        isOpen={isInviteDialogOpen}
        onOpenChange={setIsInviteDialogOpen}
        availableRoles={ROLE_PERMISSIONS[currentUserRole]?.canAssignRoles || []}
      />

      <AlertDialog
        open={!!memberToRemove}
        onOpenChange={(open: boolean) => !open && setMemberToRemove(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.teams.removeMember}</AlertDialogTitle>
            <AlertDialogDescription>
              {memberToRemove &&
                t.teams.removeMemberConfirm.replace("{name}", getMemberName(memberToRemove))}
              <br />
              <br />
              {t.teams.removeMemberWarning}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeTeamMember.isPending}>
              {t.common.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveMember}
              disabled={removeTeamMember.isPending}
              className="bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive/60"
            >
              {removeTeamMember.isPending ? t.common.loading : t.teams.removeMember}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!invitationToCancel}
        onOpenChange={(open: boolean) => !open && setInvitationToCancel(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.teams.cancelInvitation}</AlertDialogTitle>
            <AlertDialogDescription>
              {invitationToCancel &&
                t.teams.cancelInvitationConfirm.replace("{email}", invitationToCancel.email)}
              <br />
              <br />
              {t.teams.cancelInvitationWarning}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelTeamInvitation.isPending}>
              {t.common.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelInvitation}
              disabled={cancelTeamInvitation.isPending}
              className="bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive/60"
            >
              {cancelTeamInvitation.isPending ? t.common.loading : t.teams.cancelInvitation}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
