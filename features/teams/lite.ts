/**
 * Lightweight client entry for the teams feature: hooks only, no components. Use it from
 * pages that just need team data; the main barrel re-exports forms (zod, react-hook-form).
 */
export { useTeams } from "./hooks"
export { useCanEditTeamContent } from "./hooks/use-can-edit-team-content"
export { useAcceptTeamInvitation, useDeclineTeamInvitation, usePendingInvitations } from "./hooks"
export { mapInvitationAcceptError } from "./lib/map-invitation-error"
export { roleLabel } from "./components/role-badge"
