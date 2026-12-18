export * from "./components"

export {
  usePlaylists,
  useCreatePlaylist,
  useUpdatePlaylist,
  useDeletePlaylist,
  useArchivePlaylist,
  useUnarchivePlaylist,
  useAddSongsToPlaylist,
  useReorderPlaylistSongs,
  useSongFrequencies,
  playlistsKeys
} from "./hooks"

export type { Playlist, PlaylistWithSongs, PlaylistDetailProps, PlaylistListProps } from "./types"

// From the defining module, not "./utils": that barrel also re-exports DraggablePlaylist (dnd-kit)
export {
  isRecentlyPlayed,
  getFrequencyBadgeInfo,
  SONG_REPETITION_WINDOW_DAYS
} from "./utils/song-frequency"
export type { SongFrequency, SongFrequencyBadgeInfo } from "./utils/song-frequency"

export {
  api,
  rawApi,
  getPlaylists,
  getPublicPlaylistByShareCode,
  updatePlaylistAction,
  reorderPlaylistSongsAction
} from "./api"
