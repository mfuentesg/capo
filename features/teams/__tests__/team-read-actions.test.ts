const mockGetTeams = jest.fn()
const mockGetTeam = jest.fn()
const mockGetMembers = jest.fn()
const mockGetInvites = jest.fn()
const supabase = { tag: "server-client" }

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }))
jest.mock("@/lib/supabase/server", () => ({ createClient: jest.fn(async () => supabase) }))
jest.mock("../api/teamsApi", () => ({
  getTeams: (...a: unknown[]) => mockGetTeams(...a),
  getTeam: (...a: unknown[]) => mockGetTeam(...a),
  getTeamMembers: (...a: unknown[]) => mockGetMembers(...a),
  getTeamInvitations: (...a: unknown[]) => mockGetInvites(...a)
}))

import {
  getTeamsAction,
  getTeamAction,
  getTeamMembersAction,
  getTeamInvitationsAction
} from "../api/actions"

const id = "123e4567-e89b-42d3-a456-426614174000"

it("reads teams with the server client", async () => {
  mockGetTeams.mockResolvedValue([{ id }])
  await expect(getTeamsAction()).resolves.toEqual([{ id }])
  expect(mockGetTeams).toHaveBeenCalledWith(supabase)
})

it("reads a team, members and invitations with the server client", async () => {
  mockGetTeam.mockResolvedValue({ id })
  mockGetMembers.mockResolvedValue([])
  mockGetInvites.mockResolvedValue([])
  await getTeamAction(id)
  await getTeamMembersAction(id)
  await getTeamInvitationsAction(id)
  expect(mockGetTeam).toHaveBeenCalledWith(supabase, id)
  expect(mockGetMembers).toHaveBeenCalledWith(supabase, id)
  expect(mockGetInvites).toHaveBeenCalledWith(supabase, id)
})

it("rejects invalid team ids", async () => {
  await expect(getTeamAction("nope")).rejects.toThrow()
  await expect(getTeamMembersAction("nope")).rejects.toThrow()
})
