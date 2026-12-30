"use client"

import { usePathname } from "next/navigation"
import { toast } from "sonner"
import { PlaylistDraft, usePlaylistDraft } from "@/features/playlist-draft"
import { usePlaylists, useCreatePlaylist, useAddSongsToPlaylist } from "@/features/playlists/lite"
import { useUser } from "@/features/auth"
import { useTranslation } from "@/hooks/use-translation"
import type { Playlist } from "@/features/playlists/lite"
import type { AppContext } from "@/features/app-context"

/**
 * Client component that handles playlist draft state.
 * Extracted from dashboard layout to keep layout as a Server Component.
 */
export function DraftIndicator() {
  const {
    playlistDraft,
    isDraftOpen,
    setIsDraftOpen,
    clearDraft,
    restoreDraft,
    removeFromDraft,
    reorderDraft
  } = usePlaylistDraft()
  const pathname = usePathname()
  // Only the draft panel reads them, so an empty draft costs no request on any page
  const { data: playlists = [] } = usePlaylists(undefined, {
    enabled: isDraftOpen || playlistDraft.length > 0
  })
  const { data: user } = useUser()
  const { t } = useTranslation()
  const createPlaylistMutation = useCreatePlaylist()
  const addSongsMutation = useAddSongsToPlaylist()

  const isSubmitting = createPlaylistMutation.isPending || addSongsMutation.isPending

  const handleSubmit = async (
    selection:
      { type: "new"; name: string; bucket?: AppContext } | { type: "existing"; playlistId: string }
  ) => {
    if (!user?.id) return

    if (selection.type === "new") {
      const playlist: Playlist = {
        id: "",
        name: selection.name,
        songs: playlistDraft.map((s) => s.id),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
      await createPlaylistMutation.mutateAsync({
        playlist,
        userId: user.id,
        context: selection.bucket
      })
    } else {
      const targetPlaylist = playlists.find((p) => p.id === selection.playlistId)
      const existingIds = new Set(targetPlaylist?.songs ?? [])
      const newSongIds = playlistDraft.map((s) => s.id).filter((id) => !existingIds.has(id))

      if (newSongIds.length === 0) {
        toast.info(t.toasts?.songsAlreadyInPlaylist || "All songs are already in this playlist")
        return
      }

      await addSongsMutation.mutateAsync({
        playlistId: selection.playlistId,
        songIds: newSongIds
      })
    }

    clearDraft()
    setIsDraftOpen(false)
  }

  const handleClear = () => {
    const songs = playlistDraft
    clearDraft()
    toast(t.playlistDraft.cleared, {
      action: { label: t.playlistDraft.undo, onClick: () => restoreDraft(songs) }
    })
  }

  // The bar sits at the foot of a list; over a song it would cover its controls.
  if (!["/dashboard/songs", "/dashboard/playlists"].includes(pathname)) return null

  return (
    <PlaylistDraft
      songs={playlistDraft}
      playlists={playlists}
      isOpen={isDraftOpen}
      onOpenChange={setIsDraftOpen}
      onClear={handleClear}
      onRemove={removeFromDraft}
      onReorder={reorderDraft}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting}
    />
  )
}
