"use client"

import { useQuery } from "@tanstack/react-query"
import { getSongFrequenciesAllBuckets } from "../api/playlistsApi"
import { createClient } from "@/lib/supabase/client"
import { playlistsKeys } from "./query-keys"
import { useAppContext } from "@/features/app-context"
import { useUser } from "@/features/auth"

/**
 * How often each song has appeared across playlists, and when it was last played.
 *
 * Covers every bucket the user can see (personal + their teams), not just the active context:
 * the song list shows all buckets in the "All" view, so a per-context query left team songs
 * without a last-played date for members whose active context was personal.
 */
export function useSongFrequencies() {
  const { teams } = useAppContext()
  const { data: user } = useUser()
  // Sort for a stable cache key — team order in the array must not matter
  const teamIds = teams.map((t) => t.id).sort()

  return useQuery({
    queryKey: user?.id ? playlistsKeys.frequencyAll(user.id, teamIds) : playlistsKeys.frequencies(),
    // Read straight from the browser: server actions run one at a time.
    queryFn: () => getSongFrequenciesAllBuckets(createClient(), user!.id, teamIds),
    enabled: !!user?.id
  })
}
