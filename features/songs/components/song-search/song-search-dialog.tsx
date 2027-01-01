"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from "@/components/ui/command"
import { CornerDownLeft, History, Metronome, MicVocal, Music, SearchX, X } from "lucide-react"
import { DialogClose } from "@/components/ui/dialog"
import { EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { TeamIcon } from "@/components/ui/icon-picker"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useLocale } from "@/features/settings"
import { useAllSongs } from "../../hooks/use-songs"
import type { Song } from "../../types"

const RECENT = 6
const LIMIT = 30

export function SongSearchDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const [query, setQuery] = useState("")
  const [searched, setSearched] = useState("")

  useEffect(() => {
    const timer = setTimeout(() => setSearched(query.trim()), 250)
    return () => clearTimeout(timer)
  }, [query])

  const { data = [], isPending, isPlaceholderData } = useAllSongs(searched || undefined)
  // Results of an earlier search must not be opened for what is typed now
  const stale = query.trim() !== searched || isPending || isPlaceholderData
  // Songs arrive newest first
  const songs = data.slice(0, searched ? LIMIT : RECENT)

  // cmdk loses its selection when results arrive from the server: fall back to the first one
  const [picked, setPicked] = useState("")
  const selected = songs.some((song) => song.id === picked) ? picked : (songs[0]?.id ?? "")

  const select = (song: Song) => {
    if (stale) return
    const href = `/dashboard/songs/${song.id}`
    // From one song to the next, Back should still leave the songs
    if (pathname.startsWith("/dashboard/songs/")) router.replace(href)
    else router.push(href)
    onClose()
  }

  return (
    <CommandDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t.songs.searchPlaceholder}
      // The server does the searching, lyrics included
      commandProps={{ shouldFilter: false, loop: true, value: selected, onValueChange: setPicked }}
    >
      <CommandInput
        className="caret-accent-songs"
        placeholder={t.songs.searchPlaceholder}
        value={query}
        onValueChange={setQuery}
      >
        <DialogClose
          aria-label={t.common.close}
          // Inside cmdk, Enter would open the selected song instead of closing
          onKeyDown={(event) => event.key === "Enter" && event.stopPropagation()}
          className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-6 sm:w-auto sm:border sm:bg-background sm:px-1.5"
        >
          <X className="size-5 sm:hidden" />
          <kbd className="hidden font-mono text-xs sm:block">esc</kbd>
        </DialogClose>
      </CommandInput>

      <CommandList className="max-h-none min-h-0 flex-1 pb-[env(safe-area-inset-bottom)]">
        {stale && songs.length === 0 && (
          <div role="status" aria-label={t.common.loading} className="space-y-0.5 p-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex min-h-14 items-center gap-3 px-2">
                <Skeleton className="size-10 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!stale && (
          <CommandEmpty className="flex justify-center px-6 py-16">
            <EmptyHeader>
              <EmptyMedia
                variant="icon"
                className="bg-accent-songs/10 text-accent-songs ring-1 ring-accent-songs/20"
              >
                {searched ? <SearchX /> : <Music />}
              </EmptyMedia>
              <EmptyTitle className="text-base wrap-anywhere">
                {searched
                  ? t.songs.nothingMatches.replace("{query}", searched)
                  : t.songs.emptyLibraryTitle}
              </EmptyTitle>
              <EmptyDescription>
                {searched ? t.common.tryDifferentSearch : t.songs.emptyLibraryDescription}
              </EmptyDescription>
            </EmptyHeader>
          </CommandEmpty>
        )}

        {songs.length > 0 && (
          <CommandGroup
            heading={
              searched ? undefined : (
                <span className="flex items-center gap-1.5">
                  <History aria-hidden className="size-3.5" />
                  {t.songs.recentlyAdded}
                </span>
              )
            }
            // Delayed, so a fast answer does not flicker
            className={cn("transition-opacity", stale && "opacity-50 delay-150")}
          >
            {songs.map((song) => (
              <CommandItem
                key={song.id}
                value={song.id}
                onSelect={() => select(song)}
                className="data-[selected=true]:bg-accent-songs/10 data-[selected=true]:text-foreground data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-accent-songs/50"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-background font-mono text-sm font-semibold group-data-[selected=true]:border-accent-songs/50">
                  {song.key || <Music className="size-4 text-muted-foreground" />}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate font-bold leading-tight">{song.title}</p>
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    {song.artist && (
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <MicVocal aria-hidden className="size-3 shrink-0" />
                        <span className="truncate">{song.artist}</span>
                      </span>
                    )}
                    {song.bpm > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1">
                        {song.artist && "·"}
                        <Metronome aria-hidden className="size-3" />
                        {song.bpm} BPM
                      </span>
                    )}
                    {song.ownership?.type === "team" && (
                      <span className="inline-flex min-w-0 max-w-[45%] items-center gap-1">
                        {(song.artist || song.bpm > 0) && "·"}
                        <TeamIcon icon={song.ownership.teamIcon} className="size-3 shrink-0" />
                        <span className="truncate">{song.ownership.teamName}</span>
                      </span>
                    )}
                  </div>
                </div>
                <CornerDownLeft
                  aria-hidden
                  className="mr-1 hidden size-4 shrink-0 text-muted-foreground sm:group-data-[selected=true]:block"
                />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  )
}
