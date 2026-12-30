"use client"

import {
  Globe,
  Share2,
  CalendarDays,
  Music2,
  Settings,
  Copy,
  ExternalLink,
  Turtle,
  Rabbit,
  Zap
} from "lucide-react"
import { toast } from "sonner"
import { useEffect, useRef, useState, startTransition } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import type { DropResult } from "@hello-pangea/dnd"
import { useLocale } from "@/features/settings"
import { useUser } from "@/features/auth"
import { useTeams, useCanEditTeamContent } from "@/features/teams/lite"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { LyricsView, preloadLyricsView } from "@/features/lyrics-editor"
import { saveForOffline } from "@/lib/offline"
import { useUpdatePlaylist, useReorderPlaylistSongs } from "@/features/playlists/lite"
import type { PlaylistWithSongs, Playlist } from "@/features/playlists/lite"
import type { Song } from "@/features/songs/lite"
import {
  useAllUserSongSettings,
  useEffectiveSongSettings,
  useUpsertUserSongSettings,
  useUserPreferences,
  useUpdateSong,
  TagBadge
} from "@/features/songs/lite"
import { usePublicPlaylistRealtime } from "../hooks"
import { formatLongDate } from "@/lib/utils"

// Loaded on demand: pulls in @hello-pangea/dnd (~24 KB gzip), which read-only visitors never need
const ReorderableSongList = dynamic(() => import("./reorderable-song-list"))

interface ActiveSongLyricsForShareProps {
  song: Song
  onClose: () => void
  isAuthenticated: boolean
  canEdit?: boolean
  onSaveLyrics?: (lyrics: string) => Promise<unknown>
  isSaving?: boolean
  onPrevSong?: () => void
  onNextSong?: () => void
  hasPrevSong?: boolean
  hasNextSong?: boolean
  songPosition?: { current: number; total: number }
  slideDirection?: "next" | "prev"
}

function ActiveSongLyricsForShare({
  song,
  onClose,
  isAuthenticated,
  canEdit = false,
  onSaveLyrics,
  isSaving,
  onPrevSong,
  onNextSong,
  hasPrevSong,
  hasNextSong,
  songPosition,
  slideDirection
}: ActiveSongLyricsForShareProps) {
  const effectiveSettings = useEffectiveSongSettings(song)
  const { mutate: upsertSettings } = useUpsertUserSongSettings(song)
  const { data: preferences } = useUserPreferences()

  return (
    <LyricsView
      mode="panel"
      readOnly={!canEdit}
      song={{
        ...song,
        lyrics: song.lyrics ?? "",
        fontSize: song.fontSize ?? 1,
        transpose: song.transpose ?? 0,
        capo: song.capo ?? 0
      }}
      onClose={onClose}
      onSaveLyrics={canEdit ? onSaveLyrics : undefined}
      isSaving={isSaving}
      initialSettings={effectiveSettings}
      onSettingsChange={isAuthenticated ? upsertSettings : undefined}
      initialLyricsColumns={preferences?.lyricsColumns ?? 2}
      onPrevSong={onPrevSong}
      onNextSong={onNextSong}
      hasPrevSong={hasPrevSong}
      hasNextSong={hasNextSong}
      songPosition={songPosition}
      slideDirection={slideDirection}
    />
  )
}

interface PlaylistShareViewProps {
  playlist: PlaylistWithSongs
}

export function PlaylistShareView({ playlist }: PlaylistShareViewProps) {
  const { t, locale } = useLocale()
  const { data: user } = useUser()
  const { data: teams = [] } = useTeams()
  // Pre-populate individual song settings caches so the lyrics drawer has warm data on open.
  useAllUserSongSettings()
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [slideDirection, setSlideDirection] = useState<"next" | "prev" | null>(null)
  const [songs, setSongs] = useState<Song[]>(playlist.songs)
  const [localVisibility, setLocalVisibility] = useState(playlist.visibility)
  const [localGuestEditing, setLocalGuestEditing] = useState(playlist.allowGuestEditing ?? false)

  const [isSavedOffline, setIsSavedOffline] = useState(false)
  // Load the song view now, so it is part of what gets saved and opens without a network
  useEffect(() => {
    let isMounted = true
    preloadLyricsView()
      .then(saveForOffline)
      .then((saved) => isMounted && setIsSavedOffline(saved))
      .catch(() => {})
    return () => {
      isMounted = false
    }
  }, [])

  const songsCountLabel = songs.length === 1 ? t.playlistDetail.song : t.playlistDetail.songsPlural

  const reorderMutation = useReorderPlaylistSongs()
  const updateMutation = useUpdatePlaylist()
  // What the server last confirmed, to roll back to. mutateAsync, because callbacks passed to
  // mutate() only run for the latest call, so an earlier success would never be recorded.
  const confirmedRef = useRef({
    visibility: playlist.visibility,
    allowGuestEditing: playlist.allowGuestEditing ?? false
  })
  const pendingSettingsRef = useRef(0)
  const confirmedSongsRef = useRef(playlist.songs)
  const pendingReorderRef = useRef(0)

  const saveSettings = async (updates: Partial<Playlist>) => {
    pendingSettingsRef.current += 1
    try {
      const row = await updateMutation.mutateAsync({ playlistId: playlist.id, updates })
      if (row) {
        confirmedRef.current = {
          visibility: row.visibility,
          allowGuestEditing: row.allowGuestEditing ?? false
        }
      }
    } catch {
      // The mutation reports the error
    }
    // While newer changes are still saving, what is on screen is theirs
    if (--pendingSettingsRef.current > 0) return
    setLocalVisibility(confirmedRef.current.visibility)
    setLocalGuestEditing(confirmedRef.current.allowGuestEditing)
  }

  const saveOrder = async (previous: Song[], reordered: Song[], from: number, to: number) => {
    pendingReorderRef.current += 1
    try {
      await reorderMutation.mutateAsync({
        playlistId: playlist.id,
        sourceIndex: from,
        destinationIndex: to,
        currentSongs: previous.map((song) => song.id)
      })
      confirmedSongsRef.current = reordered
      pendingReorderRef.current -= 1
    } catch {
      if (--pendingReorderRef.current === 0) setSongs(confirmedSongsRef.current)
    }
  }

  const handleDragEnd = (result: DropResult) => {
    const { destination, source } = result
    if (!destination || destination.index === source.index) return

    const reordered = Array.from(songs)
    const [moved] = reordered.splice(source.index, 1)
    reordered.splice(destination.index, 0, moved)

    setSongs(reordered)
    void saveOrder(songs, reordered, source.index, destination.index)
  }

  // Not the index: changing songs must not unlock, scroll and relock the page
  const isLyricsOpen = activeIndex !== null
  useEffect(() => {
    if (!isLyricsOpen) return

    const scrollY = window.scrollY
    document.body.style.position = "fixed"
    document.body.style.top = `-${scrollY}px`
    document.body.style.width = "100%"

    return () => {
      document.body.style.position = ""
      document.body.style.top = ""
      document.body.style.width = ""
      window.scrollTo(0, scrollY)
    }
  }, [isLyricsOpen])

  // Realtime: subscribe to playlist settings and song order changes
  usePublicPlaylistRealtime(playlist.id, playlist.shareCode ?? "", {
    onSongsChange: (next) => {
      if (pendingReorderRef.current > 0) return
      confirmedSongsRef.current = next
      setSongs(next)
    },
    onPlaylistChange: ({ visibility, allowGuestEditing }) => {
      // While our own save is pending, this is an echo of an older one
      if (pendingSettingsRef.current > 0) return
      confirmedRef.current = { visibility, allowGuestEditing }
      setLocalVisibility(visibility)
      setLocalGuestEditing(allowGuestEditing)
    }
  })

  const activeSong = activeIndex !== null ? songs[activeIndex] : null
  const totalSongs = songs.length

  const { mutateAsync: updateSong, isPending: isSavingLyrics } = useUpdateSong()

  const isOwner = user && playlist.userId === user.id
  const isTeamMember = !!(user && playlist.teamId && teams.some((t) => t.id === playlist.teamId))
  const canEditTeam = useCanEditTeamContent(playlist.teamId)
  const canEditSongs = !!(isOwner || (isTeamMember && canEditTeam))

  const handleCloseDrawer = () => startTransition(() => setActiveIndex(null))
  const handlePrevSong = () => {
    if (activeIndex === null || activeIndex === 0) return
    startTransition(() => {
      setSlideDirection("prev")
      setActiveIndex(activeIndex - 1)
    })
  }
  const handleNextSong = () => {
    if (activeIndex === null || activeIndex >= totalSongs - 1) return
    startTransition(() => {
      setSlideDirection("next")
      setActiveIndex(activeIndex + 1)
    })
  }

  const copyShareUrl = async () => {
    if (!playlist.shareCode) return
    const shareUrl = `${window.location.origin}/shared/${playlist.shareCode}`
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success(t.playlistDetail.copied)
    } catch {
      toast.error(t.common.copyToClipboardFailed)
    }
  }

  const handleVisibilityChange = (checked: boolean) => {
    const newVisibility = checked ? "public" : "private"
    setLocalVisibility(newVisibility)
    if (!checked && localGuestEditing) {
      setLocalGuestEditing(false)
      void saveSettings({ visibility: newVisibility, allowGuestEditing: false })
    } else {
      void saveSettings({ visibility: newVisibility })
    }
  }

  const handleGuestEditingChange = (checked: boolean) => {
    setLocalGuestEditing(checked)
    void saveSettings({ allowGuestEditing: checked })
  }

  const canReorder = canEditSongs || localGuestEditing

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-background pb-[var(--bottom-nav,0px)]">
      <main className="mx-auto max-w-2xl px-4 pb-20 pt-8">
        {/* Playlist header */}
        <div className="rounded-2xl border border-border/50 bg-linear-to-br from-accent-playlists/10 via-accent-playlists/5 to-transparent p-7 mb-8">
          {/* Title */}
          <h1 className="text-2xl font-bold tracking-tight leading-snug mb-3">{playlist.name}</h1>
          {playlist.description && (
            <p className="text-sm text-muted-foreground mb-3">{playlist.description}</p>
          )}

          {/* Badges */}
          {/* Keeps its height while empty, so the offline badge can arrive without a shift */}
          <div className="flex min-h-7 flex-wrap items-center gap-2 mb-5">
            {localGuestEditing && (
              <Badge variant="secondary" className="px-2.5 py-1 text-xs font-normal">
                {t.playlistShare.guestEditing}
              </Badge>
            )}
            {/* In this row, so it arrives late without moving anything below */}
            {isSavedOffline && (
              <Badge
                variant="outline"
                className="px-2.5 py-1 text-xs font-normal text-muted-foreground"
                title={t.playlistShare.savedOffline}
              >
                {t.playlistShare.availableOffline}
              </Badge>
            )}
          </div>

          {/* Date and actions share a row while they fit */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {playlist.date && (
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarDays className="h-4 w-4" />
                  {formatLongDate(playlist.date, locale)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {playlist.shareCode && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 border-accent-playlists/40 text-accent-playlists hover:bg-accent-playlists/10 hover:text-accent-playlists dark:text-white dark:border-white/20 dark:hover:bg-white/10 dark:hover:text-white"
                  onClick={copyShareUrl}
                  aria-label={t.playlistShare.share}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {t.playlistShare.share}
                </Button>
              )}

              {(isOwner || isTeamMember) && (
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/dashboard/playlists?playlist=${playlist.id}`}>
                    {t.playlistShare.openInMyLists}
                  </Link>
                </Button>
              )}

              {canEditSongs && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10"
                      aria-label={t.playlistShare.settings}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72" align="end">
                    <h3 className="text-sm font-medium mb-4">{t.playlistDetail.privacySharing}</h3>
                    <div className="space-y-4">
                      {/* Public visibility */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium">{t.playlistDetail.publicVisibility}</p>
                          <p className="text-xs text-muted-foreground">
                            <Globe className="h-3 w-3 inline mr-1" />
                            {t.playlistDetail.anyoneWithLink}
                          </p>
                        </div>
                        <Switch
                          aria-label={t.playlistDetail.publicVisibility}
                          checked={localVisibility === "public"}
                          onCheckedChange={handleVisibilityChange}
                        />
                      </div>

                      {/* Share URL */}
                      {localVisibility === "public" && playlist.shareCode && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-medium text-muted-foreground">
                            {t.playlistDetail.publicUrl}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs font-mono">
                              {playlist.shareCode}
                            </code>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 shrink-0"
                              onClick={copyShareUrl}
                              aria-label={t.playlistDetail.copyLink}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 shrink-0"
                              asChild
                            >
                              <a
                                href={`/shared/${playlist.shareCode}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t.playlistDetail.openLink}
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Guest editing */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium">{t.playlistDetail.guestEditing}</p>
                          <p className="text-xs text-muted-foreground">
                            {localVisibility !== "public"
                              ? t.playlistDetail.guestEditingDisabledHint
                              : t.playlistDetail.guestsCanReorder}
                          </p>
                        </div>
                        <Switch
                          aria-label={t.playlistDetail.guestEditing}
                          checked={localGuestEditing}
                          disabled={localVisibility !== "public"}
                          onCheckedChange={handleGuestEditingChange}
                        />
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>
        </div>

        {/* Songs list */}
        {songs.length > 0 && (
          <div className="flex items-center gap-2 mb-3 px-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {songs.length} {songsCountLabel}
            </span>
          </div>
        )}
        {songs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-playlists/10">
              <Music2 className="h-6 w-6 text-accent-playlists" />
            </div>
            <p className="text-sm text-muted-foreground">{t.playlistDetail.noSongsInPlaylist}</p>
          </div>
        ) : canReorder ? (
          <ReorderableSongList
            playlistId={playlist.id}
            songs={songs}
            onDragEnd={handleDragEnd}
            onOpenSong={(index) => {
              setSlideDirection(null)
              startTransition(() => setActiveIndex(index))
            }}
          />
        ) : (
          <div className="divide-y rounded-xl border bg-card">
            {songs.map((song, index) => (
              <button
                key={song.id}
                type="button"
                className="group flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/50 first:rounded-t-xl last:rounded-b-xl active:bg-muted"
                onClick={() => {
                  setSlideDirection(null)
                  startTransition(() => setActiveIndex(index))
                }}
                aria-label={`${song.title} ${song.artist}`}
              >
                <span className="w-5 shrink-0 text-center text-xs tabular-nums text-muted-foreground transition-colors group-hover:text-accent-playlists">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-medium">{song.title}</p>
                  {song.artist && (
                    <p className="truncate text-sm text-muted-foreground">{song.artist}</p>
                  )}
                  {song.tags && song.tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {song.tags.map((tag) => (
                        <TagBadge key={tag.id} tag={tag} />
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {song.key && (
                    <Badge variant="outline" className="h-6 min-w-[24px] px-2 text-xs font-medium">
                      {song.key}
                    </Badge>
                  )}
                  {song.bpm > 0 && (
                    <Badge
                      variant="outline"
                      className="hidden h-6 items-center gap-0.5 px-2 text-xs font-normal sm:flex"
                    >
                      {song.bpm < 90 ? (
                        <Turtle className="h-3 w-3" />
                      ) : song.bpm <= 120 ? (
                        <Rabbit className="h-3 w-3" />
                      ) : (
                        <Zap className="h-3 w-3" />
                      )}
                      {song.bpm}
                    </Badge>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {/* Lyrics Sheet */}
      <Sheet open={activeIndex !== null} onOpenChange={(open) => !open && handleCloseDrawer()}>
        <SheetContent
          side="top"
          hideClose
          className="h-dvh flex flex-col gap-0 p-0 overflow-hidden rounded-none will-change-transform"
        >
          <SheetTitle className="sr-only">
            {activeSong
              ? t.songs.lyricsOf.replace("{title}", activeSong.title)
              : t.songs.lyricsTitle}
          </SheetTitle>
          <div className="relative flex h-full flex-col">
            <div className="flex-1 overflow-y-auto overflow-x-hidden">
              {activeSong && (
                <ActiveSongLyricsForShare
                  key={activeSong.id}
                  song={activeSong}
                  onClose={handleCloseDrawer}
                  isAuthenticated={!!user}
                  canEdit={canEditSongs}
                  onSaveLyrics={(lyrics) => {
                    const songId = activeSong.id
                    setSongs((prev) => prev.map((s) => (s.id === songId ? { ...s, lyrics } : s)))
                    return updateSong({ songId, updates: { lyrics } })
                  }}
                  isSaving={isSavingLyrics}
                  onPrevSong={handlePrevSong}
                  onNextSong={handleNextSong}
                  hasPrevSong={activeIndex !== null && activeIndex > 0}
                  hasNextSong={activeIndex !== null && activeIndex < totalSongs - 1}
                  songPosition={
                    activeIndex !== null
                      ? { current: activeIndex + 1, total: totalSongs }
                      : undefined
                  }
                  slideDirection={slideDirection ?? undefined}
                />
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
