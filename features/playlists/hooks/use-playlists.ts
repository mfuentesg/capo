"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getPlaylistWithSongsAction,
  createPlaylistWithResultAction,
  updatePlaylistAction,
  deletePlaylistAction,
  archivePlaylistAction,
  unarchivePlaylistAction,
  addSongsToPlaylistAction,
  reorderPlaylistSongsAction
} from "../api/actions"
import { getPlaylists, getPlaylistsAllBuckets } from "../api/playlistsApi"
import { createClient } from "@/lib/supabase/client"
import { playlistsKeys } from "./query-keys"
import { createCoalescer } from "@/lib/coalesce"
import type { Playlist } from "../types"
import { toast } from "sonner"
import { useLocale } from "@/features/settings"
import { useAppContext, useViewFilter, type AppContext } from "@/features/app-context"
import { useUser } from "@/features/auth"
import { useRouter } from "next/navigation"

type PlaylistQuerySnapshot = Array<[readonly unknown[], Playlist[] | undefined]>

function snapshotPlaylistQueries(
  queryClient: ReturnType<typeof useQueryClient>
): PlaylistQuerySnapshot {
  return queryClient.getQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() })
}

function restorePlaylistQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  snapshots?: PlaylistQuerySnapshot
) {
  if (!snapshots) return

  for (const [queryKey, data] of snapshots) {
    queryClient.setQueryData(queryKey, data)
  }
}

interface PlaylistWrites {
  /** Update, archive and unarchive calls that have not settled yet */
  pending: number
  /** Whose responses were ignored because newer writes were queued */
  skipped: Set<string>
  /** The lists as the server last confirmed them, to roll back to */
  confirmed?: PlaylistQuerySnapshot
  /** Deleted playlists: a waiting update for one of them must not be sent */
  deleted: Set<string>
  send: (
    playlistId: string,
    updates: Partial<Playlist>,
    run: (updates: Partial<Playlist>) => Promise<Playlist | undefined>
  ) => Promise<Playlist | undefined>
}

const writesByClient = new WeakMap<ReturnType<typeof useQueryClient>, PlaylistWrites>()

function playlistWrites(queryClient: ReturnType<typeof useQueryClient>) {
  let writes = writesByClient.get(queryClient)
  if (!writes) {
    writes = {
      pending: 0,
      skipped: new Set(),
      deleted: new Set(),
      send: createCoalescer<Partial<Playlist>, Playlist | undefined>((waiting, next) => ({
        ...waiting,
        ...next
      }))
    }
    writesByClient.set(queryClient, writes)
  }
  return writes
}

/** Call before the optimistic change, so the first write of a burst records the server state */
function startPlaylistWrite(queryClient: ReturnType<typeof useQueryClient>) {
  const writes = playlistWrites(queryClient)
  if (writes.pending === 0) writes.confirmed = snapshotPlaylistQueries(queryClient)
  writes.pending += 1
}

/** Records a change the server accepted */
function confirmPlaylist(
  queryClient: ReturnType<typeof useQueryClient>,
  playlistId: string,
  apply: (playlist: Playlist) => Playlist
) {
  const writes = playlistWrites(queryClient)
  writes.confirmed = writes.confirmed?.map(([key, data]) => [
    key,
    data?.map((p) => (p.id === playlistId ? apply(p) : p))
  ])
}

/**
 * Settles one write. While newer writes are queued, this response is already stale: applying
 * it would flip switches back. The last one to settle leaves the cache matching the server.
 */
function finishPlaylistWrite(
  queryClient: ReturnType<typeof useQueryClient>,
  { id, failed, row }: { id: string; failed: boolean; row?: Playlist }
) {
  const writes = playlistWrites(queryClient)
  if (--writes.pending > 0) {
    writes.skipped.add(id)
    return
  }

  if (failed) restorePlaylistQueries(queryClient, writes.confirmed)
  if (row) {
    queryClient.setQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() }, (old) =>
      old?.map((p) => (p.id === row.id ? row : p))
    )
  }
  // The returned row is enough, unless something failed or another write's response was ignored
  const isComplete = !!row && [...writes.skipped].every((skipped) => skipped === row.id)
  writes.skipped.clear()
  writes.confirmed = undefined
  if (!isComplete) void queryClient.invalidateQueries({ queryKey: playlistsKeys.lists() })
}

/**
 * Internal hook for fetching playlists from all accessible buckets
 */
function useAllPlaylists(initialData: Playlist[] | undefined, enabled: boolean) {
  const { context, teams } = useAppContext()
  const { data: user } = useUser()

  return useQuery({
    queryKey: user?.id ? playlistsKeys.listAll(user.id) : playlistsKeys.lists(),
    queryFn: async () => {
      if (!user?.id) return []
      const teamIds = teams.map((t) => t.id)
      // Read straight from the browser: server actions run one at a time.
      return getPlaylistsAllBuckets(createClient(), user.id, teamIds)
    },
    enabled: enabled && !!context && !!user?.id,
    staleTime: 30 * 1000,
    placeholderData: (previousData) => previousData,
    initialData,
    // Treat the SSR snapshot as freshly fetched so React Query does not
    // fire a redundant background request immediately on mount.
    // Passed as a function reference so it is not called during render.
    initialDataUpdatedAt: initialData ? Date.now : undefined
  })
}

/**
 * Hook to fetch playlists, routing between all-buckets and per-context queries
 * based on the current viewFilter.
 */
export function usePlaylists(initialData?: Playlist[], { enabled = true } = {}) {
  const { viewFilter } = useViewFilter()
  const { data: user } = useUser()

  const allPlaylists = useAllPlaylists(initialData, enabled)

  const filteredContext: AppContext | null =
    viewFilter.type === "personal" && user?.id
      ? { type: "personal", userId: user.id }
      : viewFilter.type === "team" && user?.id
        ? { type: "team", teamId: viewFilter.teamId, userId: user.id }
        : null

  const perContextPlaylists = useQuery({
    queryKey: filteredContext ? playlistsKeys.list(filteredContext) : playlistsKeys.lists(),
    queryFn: async () => {
      if (!filteredContext) return []
      return getPlaylists(createClient(), filteredContext)
    },
    enabled: enabled && viewFilter.type !== "all" && !!filteredContext,
    staleTime: 30 * 1000,
    placeholderData: (previousData) =>
      previousData ??
      initialData?.filter((p) =>
        filteredContext?.type === "team" ? p.teamId === filteredContext.teamId : !p.teamId
      )
  })

  if (viewFilter.type === "all") {
    return allPlaylists
  }
  return perContextPlaylists
}

/**
 * Hook to create a new playlist
 */
export function useCreatePlaylist() {
  const queryClient = useQueryClient()
  const { t } = useLocale()
  const { context } = useAppContext()
  const router = useRouter()

  return useMutation({
    mutationFn: async ({
      playlist,
      userId,
      context: contextOverride
    }: {
      playlist: Playlist
      userId: string
      context?: AppContext
    }) => {
      const result = await createPlaylistWithResultAction(
        playlist,
        userId,
        contextOverride ?? context ?? undefined
      )
      if (!result.ok) {
        throw Object.assign(new Error(result.message), { code: result.code })
      }
      return result.playlist
    },
    onSuccess: (created) => {
      // The "all" list and the new playlist's own bucket show it before the refetch lands
      queryClient.setQueriesData<Playlist[]>(
        {
          queryKey: playlistsKeys.lists(),
          predicate: ({ queryKey }) => {
            const bucket = queryKey[2] as AppContext | "all" | undefined
            if (bucket === "all" || !bucket) return true
            return bucket.type === "team" ? bucket.teamId === created.teamId : !created.teamId
          }
        },
        (old) => old && [created, ...old.filter((p) => p.id !== created.id)]
      )
      queryClient.invalidateQueries({ queryKey: playlistsKeys.lists() })
      toast.success(t.toasts?.playlistCreated || "Playlist created", {
        action: {
          label: t.toasts?.viewPlaylists || "View playlists",
          onClick: () => router.push("/dashboard/playlists")
        }
      })
    },
    onError: (error: Error & { code?: string }) => {
      console.error("Error creating playlist:", error)
      // 42501 = Postgres insufficient_privilege (row-level security rejected the insert)
      const detail =
        error.code === "42501"
          ? t.toasts?.playlistCreateForbidden ||
            "You don't have permission to create playlists in this workspace"
          : error.message
      toast.error(t.toasts?.error || "Something went wrong", { description: detail })
    }
  })
}

/**
 * Hook to update a playlist with optimistic updates
 */
export function useUpdatePlaylist() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationFn: async ({
      playlistId,
      updates
    }: {
      playlistId: string
      updates: Partial<Playlist>
    }) => {
      const writes = playlistWrites(queryClient)
      return writes.send(playlistId, updates, async (merged) =>
        writes.deleted.has(playlistId) ? undefined : updatePlaylistAction(playlistId, merged)
      )
    },
    onMutate: async ({ playlistId, updates }) => {
      await queryClient.cancelQueries({ queryKey: playlistsKeys.lists() })
      startPlaylistWrite(queryClient)
      queryClient.setQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() }, (old) =>
        old?.map((p) => (p.id === playlistId ? { ...p, ...updates } : p))
      )
      // Confirm right away; onError swaps this toast for the error (same id).
      const toastId = toast.success(t.toasts?.playlistUpdated || "Playlist updated", {
        id: `playlist-write-${playlistId}`
      })
      return { toastId }
    },
    onSuccess: (row) => {
      if (row) confirmPlaylist(queryClient, row.id, () => row)
    },
    onError: (_err, _vars, context) => {
      toast.error(t.toasts?.error || "Something went wrong", { id: context?.toastId })
    },
    onSettled: (row, error, { playlistId }) => {
      finishPlaylistWrite(queryClient, { id: playlistId, failed: !!error, row: row ?? undefined })
    }
  })
}

/**
 * Hook to delete a playlist with optimistic updates
 */
export function useDeletePlaylist() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationFn: async (playlistId: string) => {
      return deletePlaylistAction(playlistId)
    },
    onMutate: async (playlistId) => {
      playlistWrites(queryClient).deleted.add(playlistId)
      await queryClient.cancelQueries({ queryKey: playlistsKeys.lists() })
      const snapshots = snapshotPlaylistQueries(queryClient)
      queryClient.setQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() }, (old) =>
        old?.filter((p) => p.id !== playlistId)
      )
      // Confirm right away; onError swaps this toast for the error (same id).
      const toastId = toast.success(t.toasts?.playlistDeleted || "Playlist deleted")
      return { snapshots, toastId }
    },
    onError: (_err, playlistId, rollbackContext) => {
      playlistWrites(queryClient).deleted.delete(playlistId)
      restorePlaylistQueries(queryClient, rollbackContext?.snapshots)
      toast.error(t.toasts?.error || "Something went wrong", { id: rollbackContext?.toastId })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: playlistsKeys.lists() })
    }
  })
}

/**
 * Hook to archive a playlist with optimistic updates
 */
export function useArchivePlaylist() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationFn: async (playlistId: string) => {
      return archivePlaylistAction(playlistId)
    },
    onMutate: async (playlistId) => {
      await queryClient.cancelQueries({ queryKey: playlistsKeys.lists() })
      startPlaylistWrite(queryClient)
      queryClient.setQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() }, (old) =>
        old?.map((p) => (p.id === playlistId ? { ...p, archivedAt: new Date().toISOString() } : p))
      )
      // Confirm right away; onError swaps this toast for the error (same id).
      const toastId = toast.success(t.toasts?.playlistArchived || "Playlist archived", {
        id: `playlist-write-${playlistId}`
      })
      return { toastId }
    },
    onSuccess: (_, playlistId) => {
      confirmPlaylist(queryClient, playlistId, (p) => ({
        ...p,
        archivedAt: new Date().toISOString()
      }))
    },
    onError: (_err, _vars, context) => {
      toast.error(t.toasts?.error || "Something went wrong", { id: context?.toastId })
    },
    onSettled: (_data, error) => {
      // No row comes back, so the last write of a burst always refetches
      finishPlaylistWrite(queryClient, { id: "archive", failed: !!error })
    }
  })
}

/**
 * Hook to unarchive a playlist with optimistic updates
 */
export function useUnarchivePlaylist() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationFn: async (playlistId: string) => {
      return unarchivePlaylistAction(playlistId)
    },
    onMutate: async (playlistId) => {
      await queryClient.cancelQueries({ queryKey: playlistsKeys.lists() })
      startPlaylistWrite(queryClient)
      queryClient.setQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() }, (old) =>
        old?.map((p) => (p.id === playlistId ? { ...p, archivedAt: undefined } : p))
      )
      // Confirm right away; onError swaps this toast for the error (same id).
      const toastId = toast.success(t.toasts?.playlistUnarchived || "Playlist unarchived", {
        id: `playlist-write-${playlistId}`
      })
      return { toastId }
    },
    onSuccess: (_, playlistId) => {
      confirmPlaylist(queryClient, playlistId, (p) => ({ ...p, archivedAt: undefined }))
    },
    onError: (_err, _vars, context) => {
      toast.error(t.toasts?.error || "Something went wrong", { id: context?.toastId })
    },
    onSettled: (_data, error) => {
      // No row comes back, so the last write of a burst always refetches
      finishPlaylistWrite(queryClient, { id: "archive", failed: !!error })
    }
  })
}

/**
 * Hook to add multiple songs to an existing playlist
 */
export function useAddSongsToPlaylist() {
  const queryClient = useQueryClient()
  const { t } = useLocale()
  const router = useRouter()

  return useMutation({
    mutationFn: async ({ playlistId, songIds }: { playlistId: string; songIds: string[] }) => {
      return addSongsToPlaylistAction(playlistId, songIds)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: playlistsKeys.lists() })
      toast.success(t.toasts?.songsAdded || "Songs added to playlist", {
        action: {
          label: t.toasts?.viewPlaylists || "View playlists",
          onClick: () => router.push("/dashboard/playlists")
        }
      })
    },
    onError: (error) => {
      console.error("Error adding songs to playlist:", error)
      toast.error(t.toasts?.error || "Something went wrong")
    }
  })
}

/**
 * Hook to fetch a single playlist with full song data (joined query via server action)
 */
export function usePlaylistSongs(playlistId: string | null) {
  return useQuery({
    queryKey: playlistId ? playlistsKeys.detail(playlistId) : ["playlists", "detail", null],
    queryFn: async () => {
      const playlist = await getPlaylistWithSongsAction(playlistId!)
      // Zero rows is unexpected for an id we already listed; fail instead of caching "no songs"
      if (!playlist) throw new Error("Playlist not found")
      return playlist
    },
    enabled: !!playlistId,
    staleTime: 30 * 1000
  })
}

type Positions = Array<{ songId: string; position: number }>

// Each drag sends the whole order, so only the latest one waiting matters
const sendReorder = createCoalescer<Positions, void>((_, next) => next)

/**
 * Hook to reorder songs within a playlist
 */
export function useReorderPlaylistSongs() {
  const queryClient = useQueryClient()
  const { t } = useLocale()

  return useMutation({
    mutationKey: playlistsKeys.reorder(),
    mutationFn: async ({
      playlistId,
      sourceIndex,
      destinationIndex,
      currentSongs
    }: {
      playlistId: string
      sourceIndex: number
      destinationIndex: number
      currentSongs: string[]
    }) => {
      const newSongs = Array.from(currentSongs)
      const [removed] = newSongs.splice(sourceIndex, 1)
      newSongs.splice(destinationIndex, 0, removed)

      const updates = newSongs.map((songId, position) => ({ songId, position }))
      return sendReorder(playlistId, updates, (latest) =>
        reorderPlaylistSongsAction(playlistId, latest)
      )
    },
    onMutate: async ({ playlistId, sourceIndex, destinationIndex, currentSongs }) => {
      const detailKey = playlistsKeys.detail(playlistId)

      await queryClient.cancelQueries({ queryKey: playlistsKeys.lists() })
      await queryClient.cancelQueries({ queryKey: detailKey })

      const snapshots = snapshotPlaylistQueries(queryClient)
      const detailSnapshot = queryClient.getQueryData(detailKey)

      const newSongs = Array.from(currentSongs)
      const [removed] = newSongs.splice(sourceIndex, 1)
      newSongs.splice(destinationIndex, 0, removed)

      // Optimistic update: playlist list (songs as string IDs)
      queryClient.setQueriesData<Playlist[]>({ queryKey: playlistsKeys.lists() }, (old) =>
        old?.map((p) => (p.id !== playlistId ? p : { ...p, songs: newSongs }))
      )

      // Optimistic update: playlist detail (songs as full Song objects)
      const detailData = queryClient.getQueryData<{ songs: Array<{ id: string }> }>(detailKey)
      if (detailData?.songs) {
        const newDetailSongs = Array.from(detailData.songs)
        const [removedSong] = newDetailSongs.splice(sourceIndex, 1)
        newDetailSongs.splice(destinationIndex, 0, removedSong)
        queryClient.setQueryData(detailKey, { ...detailData, songs: newDetailSongs })
      }

      return { snapshots, detailSnapshot, detailKey }
    },
    onError: (_err, _vars, rollbackContext) => {
      toast.error(t.toasts?.error || "Something went wrong")
      void queryClient.invalidateQueries({ queryKey: playlistsKeys.lists() })
      restorePlaylistQueries(queryClient, rollbackContext?.snapshots)
      if (rollbackContext?.detailSnapshot !== undefined) {
        queryClient.setQueryData(rollbackContext.detailKey, rollbackContext.detailSnapshot)
      }
    }
  })
}
