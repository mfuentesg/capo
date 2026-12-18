/**
 * Server-only entry point for the playlists feature.
 *
 * Server components must import from here (not from "@/features/playlists") so the
 * feature's client components are not registered in the importing route's client manifest.
 */
export { api, rawApi } from "./api"
