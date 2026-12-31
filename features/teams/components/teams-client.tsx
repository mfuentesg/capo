"use client"

import { useState, useMemo, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useUser } from "@/features/auth"
import { useAppContext } from "@/features/app-context"
import { TeamsHeader } from "@/features/teams"
import { TeamsSearch } from "@/features/teams"
import { TeamCard } from "@/features/teams"
import { TeamsEmptyState } from "@/features/teams"
import { toast } from "sonner"
import { useHydrated } from "@/hooks/use-hydrated"
import { TeamWithMemberCount } from "@/features/teams"

import Link from "next/link"
import { useTeams, usePendingInvitations } from "../hooks/use-teams"
import type { Translations } from "@/lib/i18n/translations"

interface TeamsClientProps {
  initialTeams?: TeamWithMemberCount[]
  t: Translations
}

export function TeamsClient({ initialTeams = [], t }: TeamsClientProps) {
  const { data: user } = useUser()
  const { switchToTeam } = useAppContext()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: teams = initialTeams } = useTeams(initialTeams)
  const [searchQuery, setSearchQuery] = useState("")
  const { data: pending = [] } = usePendingInvitations()
  const invitations = useHydrated() ? pending : []
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("")

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery), 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Handle switching to a team from query parameter
  useEffect(() => {
    const switchToTeamId = searchParams.get("switchToTeamId")
    if (switchToTeamId && user?.id && teams.length > 0) {
      // Check if the team exists in the teams list
      const team = teams.find((t) => t.id === switchToTeamId)
      if (team) {
        switchToTeam(switchToTeamId)
        toast.success(t.toasts.teamSwitched.replace("{name}", team.name))
        // Remove query parameter from URL
        router.replace("/dashboard/teams")
      }
    }
  }, [searchParams, user?.id, teams, switchToTeam, router, t])

  const filteredTeams = useMemo(
    () =>
      teams.filter((team) => team.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase())),
    [teams, debouncedSearchQuery]
  )

  return (
    <div className="min-h-screen bg-background px-4 pt-6 pb-16 sm:px-6 sm:pt-10 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <TeamsHeader />
        {invitations.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 text-sm">
            <span className="font-medium">
              {t.invitations.pendingBanner.replace("{count}", String(invitations.length))}
            </span>
            <Link
              href="/dashboard/invitations"
              className="py-2 font-medium text-primary underline underline-offset-4"
            >
              {t.invitations.view}
            </Link>
          </p>
        )}
        {teams.length > 0 && (
          <div className="mt-5">
            <TeamsSearch value={searchQuery} onChange={setSearchQuery} />
          </div>
        )}

        {filteredTeams.length > 0 ? (
          <ul className="mt-6 sm:mt-8">
            {filteredTeams.map((team) => (
              <TeamCard key={team.id} team={team} memberCount={team.member_count} />
            ))}
          </ul>
        ) : (
          <TeamsEmptyState searchQuery={searchQuery} />
        )}
      </div>
    </div>
  )
}
