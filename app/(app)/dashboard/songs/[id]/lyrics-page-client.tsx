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
  SongActionsMenu,
  SongDetailsFields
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
  // The song comes from the server render, which does not see edits made here
  const [details, setDetails] = useState<Partial<Song>>({})
  const current = { ...song, ...details }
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
      song={{ ...current, lyrics: remoteLyrics ?? current.lyrics }}
      detailsSlot={
        canEdit && (
          <SongDetailsFields
            song={current}
            onSave={(updates) => {
              setDetails((previous) => ({ ...previous, ...updates }))
              updateSong({ songId: song.id, updates })
            }}
          />
        )
      }
      readOnly={!canEdit}
      onSaveLyrics={(lyrics, onSaved) =>
        saveSong({ songId: song.id, updates: { lyrics }, onSaved })
      }
      isSaving={isSaving}
      initialSettings={effectiveSettings}
      onSettingsChange={upsertSettings}
      initialLyricsColumns={initialLyricsColumns}
      initialEditing={initialEditing}
      actionsSlot={
        canEdit && (
          <SongActionsMenu
            song={current}
            showEditDetails={false}
            onUpdate={(songId, updates) => updateSong({ songId, updates })}
            onDelete={() => router.push("/dashboard/songs")}
            onTransferSuccess={() => router.push("/dashboard/songs")}
          />
        )
      }
    />
  )
}
