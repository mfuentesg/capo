"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getAllUserSongSettingsAction,
  getUserSongSettingsAction,
  upsertUserSongSettingsAction
} from "../api/actions"
import { songsKeys } from "./query-keys"
import type { Song, UserSongSettings } from "../types"
import { createCoalescer } from "@/lib/coalesce"

type Settings = Omit<UserSongSettings, "songId">

// Taps on transpose, capo or font size while one save runs collapse into one follow-up
const sendSettings = createCoalescer<Settings, UserSongSettings>((_, next) => next)

/**
 * Fetches the current user's personal settings for a specific song.
 * Returns null when no personal settings have been saved yet.
 */
export function useUserSongSettings(song: Song, initialData?: UserSongSettings | null) {
  // Prefer explicit initialData, fall back to embedded song.userSettings
  const effectiveInitialData = initialData !== undefined ? initialData : song.userSettings
  const hasInitialData = effectiveInitialData !== undefined

  return useQuery({
    queryKey: songsKeys.userSettings(song.id),
    queryFn: () => getUserSongSettingsAction(song.id),
    initialData: hasInitialData ? effectiveInitialData : undefined,
    // Mark embedded data as fresh so React Query doesn't immediately refetch on mount.
    // Pass as a function so Date.now() is evaluated lazily (not during render).
    initialDataUpdatedAt: hasInitialData ? () => Date.now() : undefined,
    staleTime: 60_000
  })
}

/**
 * Mutation to upsert the current user's personal settings for a song.
 * Merges partial updates with existing cached settings so that updating
 * only capo never resets transpose or font size.
 */
export function useUpsertUserSongSettings(song: Song) {
  const queryClient = useQueryClient()
  const queryKey = songsKeys.userSettings(song.id)

  const mutationKey = [...queryKey, "write"]
  const isLastWrite = () => queryClient.isMutating({ mutationKey }) === 1

  return useMutation({
    mutationKey,
    mutationFn: async (updates: Partial<Omit<UserSongSettings, "songId">>) => {
      const existing = queryClient.getQueryData<UserSongSettings | null>(queryKey)
      const merged: Omit<UserSongSettings, "songId"> = {
        transpose: updates.transpose ?? existing?.transpose ?? song.transpose ?? 0,
        capo: updates.capo ?? existing?.capo ?? song.capo ?? 0,
        fontSize: updates.fontSize ?? existing?.fontSize ?? song.fontSize
      }
      return sendSettings(song.id, merged, (value) => upsertUserSongSettingsAction(song.id, value))
    },
    onMutate: async (updates) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<UserSongSettings | null>(queryKey)
      queryClient.setQueryData<UserSongSettings>(queryKey, (old) => ({
        songId: song.id,
        transpose: updates.transpose ?? old?.transpose ?? song.transpose ?? 0,
        capo: updates.capo ?? old?.capo ?? song.capo ?? 0,
        fontSize: updates.fontSize ?? old?.fontSize ?? song.fontSize
      }))
      return { previous }
    },
    onError: (_err, _updates, context) => {
      if (isLastWrite()) queryClient.setQueryData(queryKey, context?.previous)
    },
    onSuccess: (data) => {
      if (isLastWrite()) queryClient.setQueryData(queryKey, data)
    }
  })
}

/**
 * Returns the effective settings for a song: user's personal overrides when available,
 * falling back to the song's authored defaults.
 */
export function useEffectiveSongSettings(song: Song) {
  const { data: userSettings } = useUserSongSettings(song)
  return {
    transpose: userSettings?.transpose ?? song.transpose ?? 0,
    capo: userSettings?.capo ?? song.capo ?? 0,
    fontSize: userSettings?.fontSize ?? song.fontSize ?? 1
  }
}

/**
 * Fetches all user song settings in a single query and pre-populates
 * individual song setting caches. Call this once at the parent view level
 * (e.g. songs list, playlist share view) so settings are warm before
 * any song detail is opened.
 */
export function useAllUserSongSettings() {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: songsKeys.allUserSettings(),
    queryFn: async () => {
      const settings = await getAllUserSongSettingsAction()
      settings.forEach((s) => {
        queryClient.setQueryData(songsKeys.userSettings(s.songId), s)
      })
      return settings
    },
    staleTime: 60_000
  })
}
