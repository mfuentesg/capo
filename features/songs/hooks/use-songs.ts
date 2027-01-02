"use client"

import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useUser } from "@/features/auth"
import {
  getSongAction,
  getSongsByIdsAction,
  getSongsAction,
  createSongAction,
  updateSongAction,
  deleteSongAction,
  transferSongToTeamAction
} from "../api/actions"
import { getSongsAllBuckets, getSongSearchTexts } from "../api/songsApi"
import { getAllUserSongSettings } from "../api/user-song-settings-api"
import { createClient } from "@/lib/supabase/client"
import { songsKeys } from "./query-keys"
import type { Song } from "../types"
import { toast } from "sonner"
import { useLocale } from "@/features/settings"
import { useAppContext, useViewFilter, type AppContext } from "@/features/app-context"

type SongQuerySnapshot = Array<[readonly unknown[], Song[] | undefined]>

function snapshotSongQueries(queryClient: ReturnType<typeof useQueryClient>): SongQuerySnapshot {
  return queryClient.getQueriesData<Song[]>({ queryKey: songsKeys.lists() })
}

function restoreSongQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  snapshots?: SongQuerySnapshot
) {
  if (!snapshots) return

  for (const [queryKey, data] of snapshots) {
    queryClient.setQueryData(queryKey, data)
  }
}

/** A toast that takes another's place keeps whatever it does not override, such as a Retry button. */
const replacing = (id: string) => ({ id, action: undefined, duration: 4000 })

/**
 * Hook for fetching songs from all accessible buckets (personal + all teams).
 * Always fetches the full set with ownership info, regardless of the current view filter.
 * Use this when you need to see songs across all contexts (e.g. the add-to-playlist sheet).
 */
export function useAllSongs(searchQuery?: string, initialData?: Song[]) {
  const { context, teams } = useAppContext()
  const { data: user } = useUser()
  // Sort for a stable cache key — team order in the array must not matter
  const teamIds = teams.map((t) => t.id).sort()

  // Only seed the cache from SSR data when there is no active search query.
  // A search query produces a different key, so the unfiltered SSR snapshot
  // must not be used as its initial value.
  const effectiveInitialData = !searchQuery ? initialData : undefined

  return useQuery({
    queryKey: user?.id ? songsKeys.listAll(user.id, teamIds, searchQuery) : songsKeys.lists(),
    queryFn: async () => {
      if (!user?.id) return []
      const teamsMeta = teams.map((t) => ({ id: t.id, name: t.name, icon: t.icon ?? null }))
      // Read straight from the browser: server actions run one at a time.
      const supabase = createClient()
      const [songs, settings] = await Promise.all([
        getSongsAllBuckets(supabase, user.id, teamIds, teamsMeta, searchQuery),
        getAllUserSongSettings(supabase, user.id)
      ])
      const settingsBySongId = new Map(settings.map((s) => [s.songId, s]))
      return songs.map((song) => ({ ...song, userSettings: settingsBySongId.get(song.id) ?? null }))
    },
    enabled: !!context && !!user?.id,
    staleTime: 30 * 1000,
    placeholderData: (previousData) => previousData,
    initialData: effectiveInitialData,
    // Treat the SSR snapshot as freshly fetched so React Query does not
    // fire a redundant background request immediately on mount.
    // Passed as a function reference so it is not called during render.
    initialDataUpdatedAt: effectiveInitialData ? Date.now : undefined
  })
}

/**
 * Lyrics and notes of every reachable song, for the search. Asked for again each time the search
 * opens, while the copy from the last time is already being searched.
 */
export function useSongSearchTexts() {
  const { context, teams } = useAppContext()
  const { data: user } = useUser()
  const teamIds = teams.map((t) => t.id).sort()

  return useQuery({
    queryKey: songsKeys.searchTexts(user?.id ?? "", teamIds),
    queryFn: () => getSongSearchTexts(createClient(), user!.id, teamIds),
    enabled: !!context && !!user?.id,
    staleTime: 0,
    gcTime: 30 * 60 * 1000
  })
}

/**
 * Hook to fetch songs, routing between all-buckets and per-context queries
 * based on the current viewFilter.
 */
export function useSongs(searchQuery?: string, initialData?: Song[]) {
  const { viewFilter } = useViewFilter()
  const { data: user } = useUser()

  const allSongs = useAllSongs(searchQuery, initialData)

  // Derive the effective context from viewFilter when not "all"
  const filteredContext: AppContext | null =
    viewFilter.type === "personal" && user?.id
      ? { type: "personal", userId: user.id }
      : viewFilter.type === "team" && user?.id
        ? { type: "team", teamId: viewFilter.teamId, userId: user.id }
        : null

  const perContextSongs = useQuery({
    queryKey: filteredContext ? songsKeys.list(filteredContext, searchQuery) : songsKeys.lists(),
    queryFn: async () => {
      if (!filteredContext) return []
      return getSongsAction(filteredContext, searchQuery)
    },
    enabled: viewFilter.type !== "all" && !!filteredContext && !!user?.id,
    staleTime: 30 * 1000,
    placeholderData: (previousData) => previousData
  })

  if (viewFilter.type === "all") {
    return allSongs
  }
  return perContextSongs
}

/**
 * Hook to fetch a single song by ID
 */
export function useSong(songId: string | null) {
  return useQuery({
    queryKey: songsKeys.detail(songId || ""),
    queryFn: async () => {
      const song = await getSongAction(songId!)
      if (!song) throw new Error("Song not found")
      return song
    },
    enabled: !!songId
  })
}

/**
 * Hook to fetch multiple songs by their IDs
 */
export function useSongsByIds(songIds: string[]) {
  return useQuery({
    queryKey: [...songsKeys.all, "byIds", [...songIds].sort().join(",")],
    queryFn: () => getSongsByIdsAction(songIds),
    enabled: songIds.length > 0
  })
}

/**
 * Hook to create a new song
 */
export function useCreateSong() {
  const queryClient = useQueryClient()
  const { t } = useLocale()
  const { context } = useAppContext()

  return useMutation({
    mutationFn: async ({
      song,
      userId,
      context: contextOverride
    }: {
      song: Partial<Song>
      userId: string
      context?: AppContext
      onRetry?: () => void
    }) => {
      return createSongAction(song, userId, contextOverride ?? context ?? undefined)
    },
    onSuccess: (newSong) => {
      const song = newSong
      queryClient.invalidateQueries({ queryKey: songsKeys.lists() })
      // Add new song to cache
      queryClient.setQueryData(songsKeys.detail(song.id), song)
      // Same id as the error, so a later success removes its Retry button
      toast.success(t.toasts?.songCreated || "Song created", replacing("song-create"))
    },
    onError: (error, { onRetry }) => {
      console.error("Error creating song:", error)
      toast.error(t.toasts?.error || "Failed to create song", {
        id: "song-create",
        action: onRetry && { label: t.common?.tryAgain || "Try again", onClick: onRetry }
      })
    }
  })
}

const songUpdateKey = [...songsKeys.all, "update"] as const

interface SongUpdate {
  songId: string
  updates: Partial<Song>
  /** Called once these changes are stored, including by a later retry. */
  onSaved?: () => void
}

/** What a song's failed saves still have to send. */
interface UnsavedChanges {
  /** The newest write to each field, so that an older failure is not sent over it. */
  latest: Partial<Record<keyof Song, object>>
  updates: Partial<Song>
  onSaved: Array<{ fields: string[]; call: () => void }>
  /** An error is on screen for this song. */
  failed?: boolean
}

const unsavedSongs = new WeakMap<QueryClient, Map<string, UnsavedChanges>>()

function unsavedChanges(queryClient: QueryClient, songId: string): UnsavedChanges {
  const songs = unsavedSongs.get(queryClient) ?? new Map<string, UnsavedChanges>()
  unsavedSongs.set(queryClient, songs)
  const changes = songs.get(songId) ?? { latest: {}, updates: {}, onSaved: [] }
  songs.set(songId, changes)
  return changes
}

/**
 * Hook to update a song with optimistic updates
 */
export function useUpdateSong() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  // Writes to the same song queued behind the one settling: its response is already stale
  const isLastWrite = (songId: string) =>
    queryClient.isMutating({
      mutationKey: songUpdateKey,
      predicate: (m) => (m.state.variables as { songId: string }).songId === songId
    }) === 1

  const retry = (songId: string) => {
    const unsaved = unsavedChanges(queryClient, songId)
    // A newer save took care of everything that had failed
    if (!Object.keys(unsaved.updates).length) return void toast.dismiss(`song-write-${songId}`)
    const callbacks = unsaved.onSaved
    unsaved.onSaved = []
    mutation.mutate({
      songId,
      updates: { ...unsaved.updates },
      onSaved: () => callbacks.forEach(({ call }) => call())
    })
  }

  const showSaveError = (songId: string) => {
    unsavedChanges(queryClient, songId).failed = true
    toast.error(t.toasts?.error || "Failed to update song", {
      id: `song-write-${songId}`,
      duration: Infinity,
      action: { label: t.common?.tryAgain || "Try again", onClick: () => retry(songId) }
    })
  }

  const mutation = useMutation({
    mutationKey: songUpdateKey,
    mutationFn: async ({ songId, updates }: SongUpdate) => {
      return updateSongAction(songId, updates)
    },
    onMutate: async ({ songId, updates }) => {
      const unsaved = unsavedChanges(queryClient, songId)
      const write = {}
      for (const field of Object.keys(updates) as Array<keyof Song>) {
        unsaved.latest[field] = write
        delete unsaved.updates[field]
      }
      unsaved.onSaved = unsaved.onSaved.filter(({ fields }) => !fields.some((f) => f in updates))

      await queryClient.cancelQueries({ queryKey: songsKeys.lists() })
      const snapshots = snapshotSongQueries(queryClient)
      queryClient.setQueriesData<Song[]>({ queryKey: songsKeys.lists() }, (old) =>
        old?.map((s) => (s.id === songId ? { ...s, ...updates } : s))
      )
      // Also update detail cache
      const previousDetail = queryClient.getQueryData<Song>(songsKeys.detail(songId))
      if (previousDetail) {
        queryClient.setQueryData(songsKeys.detail(songId), { ...previousDetail, ...updates })
      }
      // Confirm right away: the cache already shows the change, so waiting for the server
      // round trip only delays feedback. onError swaps this toast for the error (same id).
      // Lyrics save themselves on every pause in typing and the editor shows their state, so
      // a toast for each would be noise. The id is still needed for the error.
      const toastId = `song-write-${songId}`
      if (Object.keys(updates).some((field) => field !== "lyrics")) {
        toast.success(t.toasts?.songUpdated || "Song updated", replacing(toastId))
      }
      return { snapshots, previousDetail, toastId, write }
    },
    onError: (_err, { songId, updates, onSaved }, rollbackContext) => {
      const unsaved = unsavedChanges(queryClient, songId)
      const failed = (Object.keys(updates) as Array<keyof Song>).filter(
        (field) => unsaved.latest[field] === rollbackContext?.write
      )
      Object.assign(unsaved.updates, Object.fromEntries(failed.map((f) => [f, updates[f]])))
      if (onSaved && failed.length) unsaved.onSaved.push({ fields: failed, call: onSaved })
      showSaveError(songId)

      if (!isLastWrite(songId)) return
      restoreSongQueries(queryClient, rollbackContext?.snapshots)
      if (rollbackContext?.previousDetail) {
        queryClient.setQueryData(songsKeys.detail(songId), rollbackContext.previousDetail)
      }
      void queryClient.invalidateQueries({ queryKey: songsKeys.lists() })
    },
    onSuccess: (updatedSong, { songId, onSaved }) => {
      onSaved?.()
      // Something else may still be unsaved; otherwise say an earlier error is over
      const unsaved = unsavedChanges(queryClient, songId)
      if (Object.keys(unsaved.updates).length) showSaveError(songId)
      else if (unsaved.failed) {
        unsaved.failed = false
        toast.success(t.toasts?.songUpdated || "Song updated", replacing(`song-write-${songId}`))
      }

      if (!isLastWrite(songId)) return
      queryClient.setQueriesData<Song[]>({ queryKey: songsKeys.lists() }, (old) =>
        old?.map((s) => (s.id === updatedSong.id ? { ...s, ...updatedSong } : s))
      )
      queryClient.setQueryData(songsKeys.detail(updatedSong.id), updatedSong)
    }
  })

  return mutation
}

/**
 * Hook to delete a song with optimistic updates
 */
export function useDeleteSong() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationFn: async (songId: string) => {
      return deleteSongAction(songId)
    },
    onMutate: async (songId) => {
      await queryClient.cancelQueries({ queryKey: songsKeys.lists() })
      const snapshots = snapshotSongQueries(queryClient)
      queryClient.setQueriesData<Song[]>({ queryKey: songsKeys.lists() }, (old) =>
        old?.filter((s) => s.id !== songId)
      )
      const toastId = toast.success(t.toasts?.songDeleted || "Song deleted")
      return { snapshots, toastId }
    },
    onError: (_err, _songId, rollbackContext) => {
      restoreSongQueries(queryClient, rollbackContext?.snapshots)
      toast.error(t.toasts?.error || "Failed to delete song", { id: rollbackContext?.toastId })
    },
    onSuccess: (_, songId) => {
      queryClient.removeQueries({ queryKey: songsKeys.detail(songId) })
      void queryClient.invalidateQueries({ queryKey: songsKeys.lists() })
    }
  })
}

/**
 * Hook to transfer a personal song to a team
 */
export function useTransferSongToTeam() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationFn: async ({ songId, teamId }: { songId: string; teamId: string }) => {
      return transferSongToTeamAction(songId, teamId)
    },
    onMutate: async ({ songId }) => {
      await queryClient.cancelQueries({ queryKey: songsKeys.lists() })
      const snapshots = snapshotSongQueries(queryClient)
      queryClient.setQueriesData<Song[]>({ queryKey: songsKeys.lists() }, (old) =>
        old?.filter((s) => s.id !== songId)
      )
      const toastId = toast.success(t.toasts?.songTransferred || "Song transferred to team")
      return { snapshots, toastId }
    },
    onSuccess: (_, { songId }) => {
      queryClient.removeQueries({ queryKey: songsKeys.detail(songId) })
      void queryClient.invalidateQueries({ queryKey: songsKeys.lists() })
    },
    onError: (error, _vars, rollbackContext) => {
      restoreSongQueries(queryClient, rollbackContext?.snapshots)
      console.error("Error transferring song to team:", error)
      toast.error(t.toasts?.error || "Failed to transfer song", { id: rollbackContext?.toastId })
    }
  })
}
