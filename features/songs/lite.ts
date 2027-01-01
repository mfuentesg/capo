/**
 * Lightweight client entry for the songs feature.
 *
 * Use this from layouts and shared shell components instead of the main barrel
 * (`@/features/songs`), which re-exports dialogs and forms (zod, react-hook-form, ...)
 * that would otherwise be downloaded on every route.
 */
export { TagBadge } from "./components/tag-badge"
export { SongSearch } from "./components/song-search/song-search"
export { useUpdateSong } from "./hooks/use-songs"
export {
  useUserSongSettings,
  useUpsertUserSongSettings,
  useEffectiveSongSettings,
  useAllUserSongSettings
} from "./hooks/use-user-song-settings"
export { useUserPreferences } from "./hooks/use-user-preferences"
export type { Song } from "./types"
