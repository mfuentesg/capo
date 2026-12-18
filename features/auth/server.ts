/**
 * Server-only entry point for the auth feature.
 *
 * Server components and server actions must import from here (not from
 * "@/features/auth") so the feature's client components are not registered in
 * the importing route's client manifest and shipped to every page.
 */
export { getUser, getAuthUserId, getUserFromClaims } from "./api"
