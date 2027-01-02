/**
 * Lightweight client entry for the playlists feature.
 *
 * Use this from layouts and shared shell components. The main barrel
 * (`@/features/playlists`) re-exports every component, including the ones that pull in
 * react-resizable-panels, react-day-picker and dnd-kit; importing it from a layout ships
 * all of that to every route under it. This entry only exposes hooks, helpers and types.
 */
export {
  useAllPlaylists,
  usePlaylists,
  useCreatePlaylist,
  useAddSongsToPlaylist,
  useSongFrequencies
} from "./hooks"
export { isRecentlyPlayed, getFrequencyBadgeInfo } from "./utils/song-frequency"
export { api } from "./api"
export { useUpdatePlaylist, useReorderPlaylistSongs } from "./hooks/use-playlists"
export { reorderPlaylistSongsAction, updatePlaylistAction } from "./api/actions"
export type { Playlist, PlaylistWithSongs } from "./types"
export type { SongFrequency } from "./utils/song-frequency"
