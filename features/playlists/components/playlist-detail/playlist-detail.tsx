"use client"

import { useState, useRef, useEffect, useMemo, useCallback } from "react"
import {
  X,
  Calendar as CalendarIcon,
  Pencil,
  Check,
  Trash2,
  Plus,
  ListMusic,
  Globe,
  Copy,
  ExternalLink,
  Archive,
  ArchiveRestore,
  SlidersHorizontal,
  MoreVertical,
  Play,
  Share2
} from "lucide-react"
import { toast } from "sonner"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Calendar } from "@/components/ui/calendar"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog"
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent
} from "@/components/ui/empty"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { useUrlParam } from "@/hooks/use-url-param"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { cn, formatLongDate, formatDateISO, parseDateValue } from "@/lib/utils"
import { useTranslation } from "@/hooks/use-translation"
import { useLocale } from "@/features/settings"
import { LyricsView } from "@/features/lyrics-editor"
import {
  useUpdateSong,
  useUserSongSettings,
  useEffectiveSongSettings,
  useUpsertUserSongSettings,
  useAllUserSongSettings,
  useUserPreferences,
  SongSkeleton,
  SongEditDialog
} from "@/features/songs"
import type { Song } from "@/features/songs"
import { useCanEditTeamContent } from "@/features/teams/lite"
import type { Playlist } from "@/features/playlists/types"
import type { SongWithPosition, PlaylistWithSongs } from "@/types/extended"
import { DraggablePlaylist } from "@/features/playlists/utils"
import {
  useReorderPlaylistSongs,
  usePlaylistSongs,
  usePlaylistRealtime,
  useArchivePlaylist,
  useUnarchivePlaylist
} from "../../hooks"
import { playlistsKeys } from "../../hooks/query-keys"
import { removeSongFromPlaylistAction } from "../../api/actions"
import { createOverlayIds } from "@/lib/ui/stable-overlay-ids"
import { AddSongsSheet } from "./add-songs-sheet"

interface ActiveSongLyricsProps {
  song: SongWithPosition
  onClose: () => void
  onSaveLyrics: (lyrics: string, onSaved?: () => void) => Promise<unknown>
  onUpdate: (songId: string, updates: Partial<Song>) => void
  isSaving: boolean
  onPrevSong?: () => void
  onNextSong?: () => void
  hasPrevSong?: boolean
  hasNextSong?: boolean
  songPosition?: { current: number; total: number }
  slideDirection?: "next" | "prev"
}

function ActiveSongLyrics({
  song,
  onClose,
  onSaveLyrics,
  onUpdate,
  isSaving,
  onPrevSong,
  onNextSong,
  hasPrevSong,
  hasNextSong,
  songPosition,
  slideDirection,
  canEdit
}: ActiveSongLyricsProps & { canEdit: boolean }) {
  const { t } = useTranslation()
  const [isEditDetailsOpen, setIsEditDetailsOpen] = useState(false)
  const { data: userSettings, isError: isSettingsError } = useUserSongSettings(song)
  const effectiveSettings = useEffectiveSongSettings(song)
  const { mutate: upsertSettings } = useUpsertUserSongSettings(song)
  const { data: preferences } = useUserPreferences()

  // A failed fetch falls back to the song's own settings instead of a skeleton forever
  if (userSettings === undefined && !isSettingsError) {
    return <SongSkeleton />
  }

  return (
    <LyricsView
      mode="panel"
      song={{
        ...song,
        lyrics: song.lyrics ?? "",
        fontSize: song.fontSize ?? 1,
        transpose: song.transpose ?? 0,
        capo: song.capo ?? 0
      }}
      onClose={onClose}
      readOnly={!canEdit}
      onSaveLyrics={canEdit ? onSaveLyrics : undefined}
      isSaving={isSaving}
      initialSettings={effectiveSettings}
      onSettingsChange={upsertSettings}
      initialLyricsColumns={preferences?.lyricsColumns ?? 2}
      onPrevSong={onPrevSong}
      onNextSong={onNextSong}
      hasPrevSong={hasPrevSong}
      hasNextSong={hasNextSong}
      songPosition={songPosition}
      slideDirection={slideDirection}
      actionsSlot={
        <>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setIsEditDetailsOpen(true)}
            aria-label={t.songs.editDetails}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
          <SongEditDialog
            song={song}
            open={isEditDetailsOpen}
            onOpenChange={setIsEditDetailsOpen}
            onUpdate={onUpdate}
          />
        </>
      }
    />
  )
}

interface PlaylistDetailProps {
  playlist: Playlist
  onClose: () => void
  onUpdate: (playlistId: string, updates: Partial<Playlist>) => void
  onDelete: (playlistId: string) => void
}

function EditableField({
  value,
  onSave,
  className,
  inputClassName,
  multiline = false,
  allowEmpty = false,
  label
}: {
  value: string
  onSave: (value: string) => void
  className?: string
  inputClassName?: string
  multiline?: boolean
  allowEmpty?: boolean
  label?: string
}) {
  const { t } = useTranslation()
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      if (!multiline) {
        ;(inputRef.current as HTMLInputElement).select()
      }
    }
  }, [isEditing, multiline])

  const handleSave = () => {
    const trimmed = editValue.trim()
    if (trimmed !== value && (trimmed || allowEmpty)) {
      onSave(trimmed)
    } else {
      setEditValue(value)
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !multiline) {
      handleSave()
    } else if (e.key === "Escape") {
      setEditValue(value)
      setIsEditing(false)
    }
  }

  if (isEditing) {
    return (
      <div className="flex items-start gap-1.5">
        {multiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleSave}
            className={cn("min-h-20 px-2 py-1 border rounded resize-none", inputClassName)}
            rows={3}
          />
        ) : (
          <Input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleSave}
            className={cn("h-8 px-2", inputClassName)}
          />
        )}
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={handleSave}
          aria-label={t.common.save}
        >
          <Check className="h-5 w-5 text-green-600" />
        </Button>
      </div>
    )
  }

  return (
    <button
      onClick={() => {
        // The value may have changed since mount (another save, or a realtime edit)
        setEditValue(value)
        setIsEditing(true)
      }}
      className={cn(
        "group inline-flex items-center gap-1.5 rounded px-1 -ml-1 hover:bg-muted transition-colors text-left",
        className
      )}
    >
      <span className={multiline ? "whitespace-pre-wrap" : "truncate"}>{value || label}</span>
      <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity shrink-0" />
    </button>
  )
}

export function PlaylistDetail({ playlist, onClose, onUpdate, onDelete }: PlaylistDetailProps) {
  usePlaylistRealtime(playlist.id)
  const canEditSongs = useCanEditTeamContent(playlist.teamId)
  // One fetch for all songs, so moving between them does not wait on a request each time
  useAllUserSongSettings()
  const reorderMutation = useReorderPlaylistSongs()
  const archiveMutation = useArchivePlaylist()
  const unarchiveMutation = useUnarchivePlaylist()
  const { data: playlistWithSongsData, isLoading } = usePlaylistSongs(playlist.id)
  const { t } = useTranslation()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const [isCalendarOpen, setIsCalendarOpen] = useState(false)
  const { value: openSongId, open: openSong, close: closeSong } = useUrlParam("song")
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [slideDirection, setSlideDirection] = useState<"next" | "prev" | null>(null)
  const [isAddSongsOpen, setIsAddSongsOpen] = useState(false)
  const [isLinkCopied, setIsLinkCopied] = useState(false)
  const deleteDialogIds = createOverlayIds(`playlist-detail-delete-${playlist.id}`)
  const calendarPopoverIds = createOverlayIds(`playlist-detail-calendar-${playlist.id}`)

  const songsWithPosition = useMemo<SongWithPosition[]>(
    () => (playlistWithSongsData?.songs ?? []).map((song, index) => ({ ...song, position: index })),
    [playlistWithSongsData]
  )

  const playlistWithSongs = useMemo<PlaylistWithSongs>(
    () => ({
      ...playlist,
      songs: songsWithPosition
    }),
    [playlist, songsWithPosition]
  )

  const openIndex = songsWithPosition.findIndex((song) => song.id === openSongId)
  const activeIndex = openIndex < 0 ? null : openIndex

  const { mutateAsync: updateSong, isPending: isSavingLyrics } = useUpdateSong()

  const handleUpdateSongDetails = useCallback(
    (songId: string, updates: Partial<Song>) => {
      queryClient.setQueryData(
        playlistsKeys.detail(playlist.id),
        (old: PlaylistWithSongs | null | undefined) => {
          if (!old) return old
          return {
            ...old,
            songs: old.songs.map((s) => (s.id === songId ? { ...s, ...updates } : s))
          }
        }
      )
      updateSong({ songId, updates })
        .catch(() => {}) // the mutation shows the error
        .finally(() =>
          queryClient.invalidateQueries({ queryKey: playlistsKeys.detail(playlist.id) })
        )
    },
    [queryClient, playlist.id, updateSong]
  )

  const removeSongMutation = useMutation({
    mutationFn: (songId: string) => removeSongFromPlaylistAction(playlist.id, songId),
    onMutate: async (songId) => {
      const queryKey = playlistsKeys.detail(playlist.id)
      await queryClient.cancelQueries({ queryKey })
      const previousData = queryClient.getQueryData<PlaylistWithSongs>(queryKey)

      if (previousData) {
        queryClient.setQueryData<PlaylistWithSongs>(queryKey, {
          ...previousData,
          songs: previousData.songs.filter((s) => s.id !== songId)
        })
      }

      return { previousData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: playlistsKeys.lists() })
      toast.success(t.toasts.songDeleted)
    },
    onError: (_err, _songId, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(playlistsKeys.detail(playlist.id), context.previousData)
      }
      toast.error(t.toasts?.error || "Something went wrong")
    }
  })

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

  const activeSong = activeIndex !== null ? songsWithPosition[activeIndex] : null
  const totalSongs = songsWithPosition.length

  const goToSong = useCallback(
    (index: number, direction: "next" | "prev" | null) => {
      const song = songsWithPosition[index]
      if (!song) return
      setSlideDirection(direction)
      openSong(song.id)
    },
    [songsWithPosition, openSong]
  )

  const handleOpenLyrics = useCallback((index: number) => goToSong(index, null), [goToSong])

  useEffect(() => {
    if (!isLinkCopied) return
    const timeout = setTimeout(() => setIsLinkCopied(false), 1500)
    return () => clearTimeout(timeout)
  }, [isLinkCopied])

  const handleSongReorder = async (sourceIndex: number, destinationIndex: number) => {
    reorderMutation.mutate({
      playlistId: playlist.id,
      sourceIndex,
      destinationIndex,
      currentSongs: songsWithPosition.map((s) => s.id)
    })
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/shared/${playlist.shareCode}`)
    } catch {
      toast.error(t.common.copyToClipboardFailed)
      return
    }
    setIsLinkCopied(true)
    toast.success(t.playlistDetail.copied, { id: "playlist-link-copied" })
  }

  const handleVisibilityChange = (checked: boolean) => {
    if (!checked && playlist.allowGuestEditing) {
      onUpdate(playlist.id, { visibility: "private", allowGuestEditing: false })
    } else {
      onUpdate(playlist.id, { visibility: checked ? "public" : "private" })
    }
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-muted/30 border-t-2 border-accent-playlists">
      <div className="shrink-0 flex flex-col gap-2 border-b bg-card p-4 lg:p-6">
        <div className="flex items-center gap-1">
          <div className="flex-1 min-w-0">
            <EditableField
              value={playlist.name}
              onSave={(value) => onUpdate(playlist.id, { name: value })}
              className="max-w-full text-lg font-bold tracking-tight"
              inputClassName="text-base md:text-sm"
              label={t.common.clickToAdd}
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t.playlistDetail.moreActions}>
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() =>
                  playlist.archivedAt
                    ? unarchiveMutation.mutate(playlist.id)
                    : archiveMutation.mutate(playlist.id)
                }
              >
                {playlist.archivedAt ? (
                  <ArchiveRestore className="h-4 w-4" />
                ) : (
                  <Archive className="h-4 w-4" />
                )}
                {playlist.archivedAt ? t.playlists.unarchive : t.playlists.archive}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                {t.playlistDetail.deletePlaylist}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={t.common.close}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                id={calendarPopoverIds.triggerId}
                aria-controls={calendarPopoverIds.contentId}
                className="gap-1.5 rounded-full font-normal"
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                {playlist.date ? formatLongDate(playlist.date, locale) : t.playlistDetail.pickDate}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0"
              align="start"
              id={calendarPopoverIds.contentId}
              aria-labelledby={calendarPopoverIds.triggerId}
            >
              <Calendar
                mode="single"
                selected={playlist.date ? parseDateValue(playlist.date) : undefined}
                onSelect={(date) => {
                  if (date) {
                    onUpdate(playlist.id, { date: formatDateISO(date) })
                    setIsCalendarOpen(false)
                  }
                }}
                autoFocus
              />
            </PopoverContent>
          </Popover>
          <span>
            {playlist.songs.length}{" "}
            {playlist.songs.length === 1 ? t.playlistDetail.song : t.playlistDetail.songsPlural}
          </span>
        </div>

        <EditableField
          value={playlist.description || ""}
          onSave={(value) => onUpdate(playlist.id, { description: value })}
          className="self-start text-sm text-muted-foreground"
          inputClassName="text-base md:text-sm"
          multiline
          allowEmpty
          label={t.playlistDetail.addDescription}
        />

        <div className="flex gap-2 pt-1">
          <Button
            className="flex-1 gap-2 sm:flex-initial"
            disabled={totalSongs === 0}
            onClick={() => handleOpenLyrics(0)}
          >
            <Play className="h-4 w-4" />
            {t.playlistDetail.play}
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="flex-1 gap-2 sm:flex-initial">
                {playlist.visibility === "public" ? (
                  <Globe className="h-4 w-4" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                {t.playlistDetail.share}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 space-y-4">
              <label className="flex items-center justify-between gap-4">
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">
                    {t.playlistDetail.publicVisibility}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t.playlistDetail.anyoneWithLink}
                  </span>
                </span>
                <Switch
                  aria-label={t.playlistDetail.publicVisibility}
                  checked={playlist.visibility === "public"}
                  onCheckedChange={handleVisibilityChange}
                />
              </label>
              {playlist.visibility === "public" && playlist.shareCode && (
                <div className="space-y-2">
                  <code className="block truncate rounded bg-muted px-2 py-1.5 text-xs">
                    {`/shared/${playlist.shareCode}`}
                  </code>
                  <div className="flex gap-2">
                    {/* Touch has no hover state: without the press style a tap shows nothing */}
                    <Button size="sm" className="flex-1 gap-1.5 active:scale-95" onClick={copyLink}>
                      {isLinkCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {t.playlistDetail.copyLink}
                    </Button>
                    <Button size="sm" variant="outline" asChild>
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
              <label className="flex items-center justify-between gap-4">
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">{t.playlistDetail.guestEditing}</span>
                  <span className="block text-xs text-muted-foreground">
                    {playlist.visibility !== "public"
                      ? t.playlistDetail.guestEditingDisabledHint
                      : t.playlistDetail.guestsCanReorder}
                  </span>
                </span>
                <Switch
                  aria-label={t.playlistDetail.guestEditing}
                  checked={playlist.allowGuestEditing || false}
                  disabled={playlist.visibility !== "public"}
                  onCheckedChange={(checked) =>
                    onUpdate(playlist.id, { allowGuestEditing: checked })
                  }
                />
              </label>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="min-w-0 flex-1 overflow-y-auto p-4 lg:p-6">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <SongSkeleton key={i} />
            ))}
          </div>
        ) : playlist.songs.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListMusic />
              </EmptyMedia>
              <EmptyTitle>{t.playlistDetail.noSongsInPlaylist}</EmptyTitle>
              <EmptyDescription>{t.playlistDetail.addSongsDescription}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm" className="gap-2" onClick={() => setIsAddSongsOpen(true)}>
                <Plus className="h-4 w-4" />
                {t.playlistDetail.addSongsButton}
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            <DraggablePlaylist
              playlist={playlistWithSongs}
              songs={songsWithPosition}
              onPlaylistSort={handleSongReorder}
              onSongClick={handleOpenLyrics}
              onRemoveSong={(songId) => removeSongMutation.mutate(songId)}
            />
            <Button
              variant="ghost"
              className="mt-3 w-full gap-2 border border-dashed"
              onClick={() => setIsAddSongsOpen(true)}
            >
              <Plus className="h-4 w-4" />
              {t.playlistDetail.addSongsButton}
            </Button>
          </>
        )}
      </div>

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent id={deleteDialogIds.contentId}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.playlistDetail.deletePlaylistConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.playlistDetail.deletePlaylistConfirmDescription.replace("{name}", playlist.name)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => onDelete(playlist.id)}>
              {t.playlistDetail.deletePlaylist}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Lyrics Sheet */}
      <Sheet
        open={activeIndex !== null}
        onOpenChange={(open) => {
          if (!open) closeSong()
        }}
      >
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
                <ActiveSongLyrics
                  key={activeSong.id}
                  canEdit={canEditSongs}
                  song={activeSong}
                  onClose={closeSong}
                  onPrevSong={() => goToSong((activeIndex ?? 0) - 1, "prev")}
                  onNextSong={() => goToSong((activeIndex ?? 0) + 1, "next")}
                  hasPrevSong={activeIndex !== null && activeIndex > 0}
                  hasNextSong={activeIndex !== null && activeIndex < totalSongs - 1}
                  songPosition={
                    activeIndex !== null
                      ? { current: activeIndex + 1, total: totalSongs }
                      : undefined
                  }
                  slideDirection={slideDirection ?? undefined}
                  onSaveLyrics={(lyrics, onSaved) => {
                    const songId = activeSong.id
                    const queryKey = playlistsKeys.detail(playlist.id)
                    queryClient.setQueryData(
                      queryKey,
                      (old: PlaylistWithSongs | null | undefined) => {
                        if (!old) return old
                        return {
                          ...old,
                          songs: old.songs.map((s) => (s.id === songId ? { ...s, lyrics } : s))
                        }
                      }
                    )
                    return updateSong({ songId, updates: { lyrics }, onSaved }).finally(() =>
                      queryClient.invalidateQueries({ queryKey })
                    )
                  }}
                  onUpdate={handleUpdateSongDetails}
                  isSaving={isSavingLyrics}
                />
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Add Songs Sheet */}
      <AddSongsSheet
        open={isAddSongsOpen}
        onClose={() => setIsAddSongsOpen(false)}
        playlistId={playlist.id}
        existingSongIds={songsWithPosition.map((s) => s.id)}
        playlistUserId={playlist.userId}
        playlistTeamId={playlist.teamId}
      />
    </div>
  )
}
