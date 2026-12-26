"use client"

import { useEffect, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { songsKeys } from "./query-keys"

/**
 * Real-time hook for a single song.
 * Subscribes to changes in the 'songs' and 'user_song_settings' tables
 * and invalidates the corresponding React Query caches.
 *
 * @param songId - Song UUID to subscribe to
 */
export function useSongRealtime(songId: string, onLyricsChange?: (lyrics: string) => void) {
  const queryClient = useQueryClient()
  const onLyricsChangeRef = useRef(onLyricsChange)
  useEffect(() => {
    onLyricsChangeRef.current = onLyricsChange
  })

  useEffect(() => {
    if (!songId) return

    const supabase = createClient()
    // Unique per effect run: supabase-js reuses a channel with the same topic, and adding
    // `postgres_changes` callbacks to one that is already subscribed throws.
    const nonce = Math.random().toString(36).slice(2)
    const channel = supabase
      .channel(`song:${songId}:${nonce}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "songs",
          filter: `id=eq.${songId}`
        },
        (payload) => {
          // The song page renders server data, so hand it new lyrics directly. A missing
          // value means the column was not part of the event, not that it was emptied.
          const { lyrics } = (payload?.new ?? {}) as { lyrics?: string | null }
          if (lyrics !== undefined) onLyricsChangeRef.current?.(lyrics ?? "")
          // Invalidate the song detail query
          // Note: The specific key might depend on how songs are fetched,
          // but usually this would invalidate any song list or detail query.
          queryClient.invalidateQueries({ queryKey: songsKeys.lists() })
          // If there's a specific song detail key, it should be used here.
          // In this app, song detail is often passed as initial data or fetched via api.getSong.
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "user_song_settings",
          filter: `song_id=eq.${songId}`
        },
        () => {
          queryClient.invalidateQueries({ queryKey: songsKeys.userSettings(songId) })
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [songId, queryClient])
}
