"use client"

import { useTeams } from "./use-teams"

/**
 * Whether the current user may change content of this team. Personal content (no team) is
 * always theirs. The database enforces this; hiding controls avoids a "saved" that then fails.
 */
export function useCanEditTeamContent(teamId: string | null | undefined): boolean {
  const { data: teams = [] } = useTeams()
  if (!teamId) return true
  return teams.find((team) => team.id === teamId)?.role !== "viewer"
}
