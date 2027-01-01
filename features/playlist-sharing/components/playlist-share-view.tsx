"use client"

import {
  Globe,
  Share2,
  CalendarDays,
  CloudCheck,
  GripVertical,
  Music2,
  Play,
  Settings,
  Copy,
  ExternalLink
} from "lucide-react"
import { toast } from "sonner"
import { useEffect, useMemo, useRef, useState } from "react"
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
  useUpdateSong
} from "@/features/songs/lite"
import { useUrlParam } from "@/hooks/use-url-param"
import { usePublicPlaylistRealtime } from "../hooks"
import { SharedSongRow, SHARED_SONG_ROW_SURFACE } from "./shared-song-row"
import { cn, formatLongDate } from "@/lib/utils"

// Loaded on demand: pulls in @hello-pangea/dnd (~24 KB gzip), which read-only visitors never need
const ReorderableSongList = dynamic(() => import("./reorderable-song-list"))

interface ActiveSongLyricsForShareProps {
  song: Song
  onClose: () => void
  isAuthenticated: boolean
  canEdit?: boolean
  onSaveLyrics?: (lyrics: string, onSaved?: () => void) => Promise<unknown>
  isSaving?: boolean
  onPrevSong?: () => void
  onNextSong?: () => void
  hasPrevSong?: boolean
  hasNextSong?: boolean
  songPosition?: { current: number; total: number }
  nextSong?: Song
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
  nextSong,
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
      nextSong={nextSong}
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
  const { data: userSongSettings, isLoading: isLoadingSettings } = useAllUserSongSettings()
  const settingsBySong = useMemo(
    () => new Map(userSongSettings?.map((settings) => [settings.songId, settings])),
    [userSongSettings]
  )
  // In the address, so Back returns to the setlist instead of leaving the page. By id, so a
  // setlist reordered by someone else does not change the song being played.
  const { value: openSongId, open: openSong, close: closeSong } = useUrlParam("song")
  const [lastOpenedSongId, setLastOpenedSongId] = useState(openSongId)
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

  const openIndex = songs.findIndex((song) => song.id === openSongId)
  const activeIndex = openIndex < 0 ? null : openIndex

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
      // After moving through the setlist, the place to return to may be further down. In the next
      // frame, because the browser puts back its own scroll position after Back.
      requestAnimationFrame(() => {
        document.querySelector("[data-last-opened]")?.scrollIntoView?.({ block: "nearest" })
      })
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
  const following = activeIndex !== null ? songs[activeIndex + 1] : undefined
  const nextSong = following && {
    ...following,
    transpose: settingsBySong.get(following.id)?.transpose ?? following.transpose
  }

  const { mutateAsync: updateSong, isPending: isSavingLyrics } = useUpdateSong()

  const isOwner = user && playlist.userId === user.id
  const isTeamMember = !!(user && playlist.teamId && teams.some((t) => t.id === playlist.teamId))
  const canEditTeam = useCanEditTeamContent(playlist.teamId)
  const canEditSongs = !!(isOwner || (isTeamMember && canEditTeam))

  const goToSong = (index: number, direction: "next" | "prev" | null) => {
    const song = songs[index]
    if (!song) return
    setSlideDirection(direction)
    setLastOpenedSongId(song.id)
    openSong(song.id)
  }

  /** Phones get the system sheet (WhatsApp and so on); with a mouse, copying is what is wanted */
  const shareLink = async () => {
    const canUseSheet =
      typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches
    if (!canUseSheet) return copyShareUrl()
    try {
      await navigator.share({
        title: playlist.name,
        url: `${window.location.origin}/shared/${playlist.shareCode}`
      })
    } catch (error) {
      // Closing the sheet is not a failure
      if (error instanceof Error && error.name !== "AbortError") await copyShareUrl()
    }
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
      <main className="mx-auto max-w-2xl px-4 pb-20 pt-4 sm:pt-8">
        {/* Playlist header */}
        <div className="rounded-2xl border border-border/50 bg-linear-to-br from-accent-playlists/10 via-accent-playlists/5 to-transparent p-5 mb-5 sm:p-7 sm:mb-6">
          <h1 className="text-2xl font-bold tracking-tight leading-snug text-balance">
            {playlist.name}
          </h1>

          {/* Date, size and state */}
          <div className="mt-1.5 flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
            {playlist.date && (
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {formatLongDate(playlist.date, locale)}
              </span>
            )}
            <span>
              {totalSongs} {songsCountLabel}
            </span>
            {canEditSongs && localGuestEditing && (
              <Badge variant="secondary" className="px-2.5 py-1 text-xs font-normal">
                {t.playlistShare.guestEditing}
              </Badge>
            )}
            {/* Holds its place from the start: it arrives late and must not push the songs down */}
            <span
              role="img"
              aria-label={t.playlistShare.availableOffline}
              title={t.playlistShare.savedOffline}
              className={cn(!isSavedOffline && "invisible")}
            >
              <CloudCheck className="h-4 w-4" />
            </span>
          </div>

          {playlist.description && (
            <p className="mt-2 whitespace-pre-line text-sm text-foreground/80">
              {playlist.description}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {totalSongs > 0 && (
              <Button
                className="h-11 flex-1 gap-2 sm:h-10 sm:flex-initial"
                onClick={() => goToSong(0, null)}
              >
                <Play className="h-4 w-4" />
                {t.playlistDetail.play}
              </Button>
            )}

            {playlist.shareCode && (
              <Button
                variant="outline"
                className="h-11 flex-1 gap-2 sm:h-10 sm:flex-initial"
                onClick={shareLink}
              >
                <Share2 className="h-4 w-4" />
                {t.playlistShare.share}
              </Button>
            )}

            {(isOwner || isTeamMember) && (
              <Button variant="ghost" className="h-11 sm:h-10" asChild>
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
                    className="ml-auto h-11 w-11 sm:h-10 sm:w-10"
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
                          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" asChild>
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

        {/* Songs list */}
        {canReorder && totalSongs > 1 && (
          <p className="mb-2 px-1 text-xs text-muted-foreground">
            <GripVertical aria-hidden className="mr-0.5 inline h-3.5 w-3.5 align-text-bottom" />
            {t.playlistShare.reorderHint}
          </p>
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
            lastOpenedSongId={lastOpenedSongId}
            settingsBySong={settingsBySong}
            onDragEnd={handleDragEnd}
            onOpenSong={(index) => goToSong(index, null)}
          />
        ) : (
          <ol className="divide-y overflow-hidden rounded-xl border bg-card">
            {songs.map((song, index) => (
              <li key={song.id} className={SHARED_SONG_ROW_SURFACE}>
                <SharedSongRow
                  song={song}
                  position={index + 1}
                  settings={settingsBySong.get(song.id)}
                  isLastOpened={song.id === lastOpenedSongId}
                  onOpen={() => goToSong(index, null)}
                />
              </li>
            ))}
          </ol>
        )}
        {/* Last, so it can arrive late without moving anything */}
        {isSavedOffline && totalSongs > 0 && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            {t.playlistShare.savedOffline}
          </p>
        )}
      </main>

      {/* Lyrics Sheet */}
      <Sheet open={activeIndex !== null} onOpenChange={(open) => !open && closeSong()}>
        <SheetContent
          side="top"
          hideClose
          // It covers the bottom navigation, so its controls need not stay clear of it
          className="h-dvh flex flex-col gap-0 p-0 overflow-hidden rounded-none will-change-transform [--bottom-nav:env(safe-area-inset-bottom,0px)]"
          onCloseAutoFocus={(event) => {
            const lastOpened = document.querySelector<HTMLElement>("[data-last-opened]")
            if (!lastOpened) return
            event.preventDefault()
            lastOpened.focus({ preventScroll: true })
          }}
        >
          <SheetTitle className="sr-only">
            {activeSong
              ? t.songs.lyricsOf.replace("{title}", activeSong.title)
              : t.songs.lyricsTitle}
          </SheetTitle>
          <div className="relative flex h-full flex-col">
            <div className="flex-1 overflow-y-auto overflow-x-hidden">
              {/* The view reads its settings once: a link straight to a song waits for them */}
              {activeSong && user && isLoadingSettings && (
                <div aria-busy="true" className="min-h-[50vh]" />
              )}
              {activeSong && !(user && isLoadingSettings) && (
                <ActiveSongLyricsForShare
                  key={activeSong.id}
                  song={activeSong}
                  onClose={closeSong}
                  isAuthenticated={!!user}
                  canEdit={canEditSongs}
                  onSaveLyrics={(lyrics, onSaved) => {
                    const songId = activeSong.id
                    setSongs((prev) => prev.map((s) => (s.id === songId ? { ...s, lyrics } : s)))
                    return updateSong({ songId, updates: { lyrics }, onSaved })
                  }}
                  isSaving={isSavingLyrics}
                  onPrevSong={() => goToSong((activeIndex ?? 0) - 1, "prev")}
                  onNextSong={() => goToSong((activeIndex ?? 0) + 1, "next")}
                  hasPrevSong={activeIndex !== null && activeIndex > 0}
                  hasNextSong={activeIndex !== null && activeIndex < totalSongs - 1}
                  songPosition={
                    activeIndex !== null
                      ? { current: activeIndex + 1, total: totalSongs }
                      : undefined
                  }
                  nextSong={nextSong}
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
