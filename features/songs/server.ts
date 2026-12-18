/**
 * Server-only entry point for the songs feature.
 *
 * Server components and server actions must import from here (not from
 * "@/features/songs") so the feature's client components are not registered in
 * the importing route's client manifest and shipped to every page.
 */
export { getUserPreferences } from "./api"
