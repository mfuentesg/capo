"use client"

import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { playlistsKeys } from "./query-keys"
import { debounce } from "@/lib/debounce"

/**
 * Real-time hook for playlist collaboration (dashboard view)
 * Subscribes to playlist_songs changes and invalidates the React Query detail cache.
 *
 * @param playlistId - Playlist UUID to subscribe to
 * @returns { isConnected } - Whether the channel is subscribed
 */
export function usePlaylistRealtime(playlistId: string) {
  const queryClient = useQueryClient()
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    if (!playlistId) return

    const supabase = createClient()
    // Unique per effect run: supabase-js reuses a channel with the same topic, and adding
    // `postgres_changes` callbacks to one that is already subscribed throws.
    const nonce = Math.random().toString(36).slice(2)
    // A reorder emits an event per row, and every refetch queues ahead of the user's next tap
    const refetch = debounce(() => {
      // Our own drag is still saving: the cache is newer than the server
      if (queryClient.isMutating({ mutationKey: playlistsKeys.reorder() }) > 0) {
        refetch()
        return
      }
      void queryClient.invalidateQueries({ queryKey: playlistsKeys.detail(playlistId) })
    }, 400)

    const channel = supabase
      .channel(`playlist:${playlistId}:${nonce}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "playlist_songs",
          filter: `playlist_id=eq.${playlistId}`
        },
        refetch
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "songs"
          // No row-level filter: songs.playlist_id doesn't exist (relationship is via
          // playlist_songs). Instead, the handler checks the changed song id against
          // the cached playlist and skips invalidation for unrelated songs.
        },
        (payload) => {
          const changedId =
            (payload.new as { id?: string } | null)?.id ??
            (payload.old as { id?: string } | null)?.id
          const cached = queryClient.getQueryData<{ songs?: Array<{ id: string }> }>(
            playlistsKeys.detail(playlistId)
          )
          // Only skip when we can prove the song isn't in this playlist
          if (changedId && cached?.songs && !cached.songs.some((s) => s.id === changedId)) {
            return
          }
          refetch()
        }
      )
      .subscribe((status) => {
        setIsConnected(status === "SUBSCRIBED")
      })

    return () => {
      refetch.cancel()
      void supabase.removeChannel(channel)
      setIsConnected(false)
    }
  }, [playlistId, queryClient])

  return { isConnected }
}
