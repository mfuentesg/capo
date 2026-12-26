"use client"

import { useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useCanEditTeamContent } from "@/features/teams/lite"
import {
  useUpdateSong,
  useUserSongSettings,
  useEffectiveSongSettings,
  useUpsertUserSongSettings,
  useSongRealtime,
  SongActionsMenu
} from "@/features/songs"
import { LyricsView } from "@/features/lyrics-editor"
import type { Song, UserSongSettings } from "@/features/songs"

interface LyricsPageClientProps {
  song: Song
  initialUserSettings: UserSongSettings | null
  initialLyricsColumns?: 1 | 2
}

export function LyricsPageClient({
  song,
  initialUserSettings,
  initialLyricsColumns = 2
}: LyricsPageClientProps) {
  const router = useRouter()
  const [remoteLyrics, setRemoteLyrics] = useState<string>()
  useSongRealtime(song.id, setRemoteLyrics)
  const canEdit = useCanEditTeamContent(song.teamId)
  const { mutate: updateSong, mutateAsync: saveSong, isPending: isSaving } = useUpdateSong()
  useUserSongSettings(song, initialUserSettings)
  const effectiveSettings = useEffectiveSongSettings(song)
  const { mutate: upsertSettings } = useUpsertUserSongSettings(song)
  const searchParams = useSearchParams()
  const initialEditing = searchParams.get("edit") === "true"

  return (
    <LyricsView
      song={{ ...song, lyrics: remoteLyrics ?? song.lyrics }}
      readOnly={!canEdit}
      onSaveLyrics={(lyrics) => saveSong({ songId: song.id, updates: { lyrics } })}
      isSaving={isSaving}
      initialSettings={effectiveSettings}
      onSettingsChange={upsertSettings}
      initialLyricsColumns={initialLyricsColumns}
      initialEditing={initialEditing}
      actionsSlot={
        canEdit && (
          <SongActionsMenu
            song={song}
            onUpdate={(songId, updates) => updateSong({ songId, updates })}
            onDelete={() => router.push("/dashboard/songs")}
            onTransferSuccess={() => router.push("/dashboard/songs")}
          />
        )
      }
    />
  )
}
