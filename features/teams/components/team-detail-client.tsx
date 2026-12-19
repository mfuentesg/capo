"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { teamsKeys } from "../hooks/query-keys"
import { getTeamAction, getTeamMembersAction, getTeamInvitationsAction } from "../api/actions"
import { useUser } from "@/features/auth"
import { useAppContext } from "@/features/app-context"
import {
  useDeleteTeam,
  useLeaveTeam,
  useUpdateTeam,
  useTransferOwnershipAndStay,
  useTransferAndLeave
} from "../hooks"
import type { Tables, TablesUpdate } from "@/lib/supabase/database.types"
import type { UserInfo } from "@/features/auth"
import { TeamDetailHeader } from "@/features/teams"
import { TeamMembersSection } from "@/features/teams"
import { TeamDangerZone } from "@/features/teams"

interface TeamDetailClientProps {
  initialTeam: Tables<"teams">
  initialMembers: (Tables<"team_members"> & {
    user_full_name: string | null
    user_email: string | null
    user_avatar_url: string | null
  })[]
  initialInvitations: Tables<"team_invitations">[]
  initialUser?: UserInfo | null
}

export function TeamDetailClient({
  initialTeam,
  initialMembers,
  initialInvitations,
  initialUser
}: TeamDetailClientProps) {
  const { data: user } = useUser(initialUser)
  const { context, switchToPersonal } = useAppContext()

  const onTeamActionSuccess = (teamId: string) => {
    if (context?.type === "team" && context.teamId === teamId) {
      switchToPersonal()
    }
  }

  const deleteTeamMutation = useDeleteTeam({ onSuccess: onTeamActionSuccess })
  const leaveTeamMutation = useLeaveTeam({ onSuccess: onTeamActionSuccess })
  const updateTeamMutation = useUpdateTeam()
  const transferOwnershipMutation = useTransferOwnershipAndStay()
  const transferAndLeaveMutation = useTransferAndLeave({ onSuccess: onTeamActionSuccess })

  // Use React Query to manage team data for optimistic updates
  const { data: team = initialTeam } = useQuery<
    Tables<"teams">,
    Error,
    Tables<"teams">,
    readonly unknown[]
  >({
    queryKey: teamsKeys.detail(initialTeam.id),
    queryFn: async () => {
      const teamData = await getTeamAction(initialTeam.id)
      // A missing row is unexpected here (we render from initialData): fail instead of caching it
      if (!teamData) throw new Error("Team not found")
      return teamData
    },
    enabled: !!user?.id,
    initialData: initialTeam,
    staleTime: 30 * 1000
  })

  const { data: members } = useQuery<
    (Tables<"team_members"> & {
      user_full_name: string | null
      user_email: string | null
      user_avatar_url: string | null
    })[],
    Error,
    (Tables<"team_members"> & {
      user_full_name: string | null
      user_email: string | null
      user_avatar_url: string | null
    })[],
    readonly unknown[]
  >({
    queryKey: teamsKeys.members(initialTeam.id),
    queryFn: async () => await getTeamMembersAction(initialTeam.id),
    enabled: !!user?.id,
    initialData: initialMembers as (Tables<"team_members"> & {
      user_full_name: string | null
      user_email: string | null
      user_avatar_url: string | null
    })[],
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000
  })

  const { data: invitations } = useQuery<
    Tables<"team_invitations">[],
    Error,
    Tables<"team_invitations">[],
    readonly unknown[]
  >({
    queryKey: teamsKeys.invitations(initialTeam.id),
    queryFn: async () => await getTeamInvitationsAction(initialTeam.id),
    enabled: !!user?.id,
    initialData: initialInvitations,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000
  })

  const isOwner = user?.id === team.created_by
  const resolvedMembers = members ?? initialMembers
  const resolvedInvitations = invitations ?? initialInvitations
  const currentUserRole = resolvedMembers.find((member) => member.user_id === user?.id)?.role

  const handleUpdate = (updates: TablesUpdate<"teams">) => {
    updateTeamMutation.mutate({ teamId: team.id, updates })
  }

  const handleDelete = () => {
    deleteTeamMutation.mutate(team.id)
  }

  const handleLeave = () => {
    leaveTeamMutation.mutate(team.id)
  }

  const handleTransferOwnership = (newOwnerId: string) => {
    transferOwnershipMutation.mutate({
      teamId: team.id,
      newOwnerId
    })
  }

  const handleTransferAndLeave = (newOwnerId: string) => {
    transferAndLeaveMutation.mutate({ teamId: team.id, newOwnerId })
  }

  return (
    <div className="relative min-h-screen bg-background p-4 sm:p-6 lg:p-8 overflow-x-hidden">
      {/* Gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
        <div
          className="absolute -top-40 -left-40 h-80 w-80 rounded-full opacity-[0.07] blur-3xl"
          style={{ background: "var(--color-accent-teams, oklch(0.495 0.265 295))" }}
        />
        <div
          className="absolute top-20 -right-32 h-72 w-72 rounded-full opacity-[0.05] blur-3xl"
          style={{ background: "var(--color-primary)" }}
        />
      </div>
      <div className="mx-auto max-w-4xl space-y-6">
        <TeamDetailHeader
          team={team}
          onUpdate={handleUpdate}
          isOwner={isOwner}
          currentUserRole={currentUserRole}
        />
        <TeamMembersSection
          members={resolvedMembers}
          invitations={resolvedInvitations}
          teamId={team.id}
          currentUserId={user?.id}
          currentUserRole={currentUserRole}
        />
        {user && (
          <TeamDangerZone
            teamName={team.name}
            members={resolvedMembers}
            currentUserId={user.id}
            isOwner={isOwner}
            onLeave={handleLeave}
            onDelete={handleDelete}
            onTransferOwnership={handleTransferOwnership}
            onTransferAndLeave={handleTransferAndLeave}
            isDeleting={deleteTeamMutation.isPending}
            isTransferring={
              transferOwnershipMutation.isPending || transferAndLeaveMutation.isPending
            }
            isLeaving={leaveTeamMutation.isPending}
          />
        )}
      </div>
    </div>
  )
}
