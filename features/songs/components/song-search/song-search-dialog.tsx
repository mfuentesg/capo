"use client"

import { useEffect, useState, type KeyboardEvent } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useLocale } from "@/features/settings"
import { cn } from "@/lib/utils"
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
  const [highlighted, setHighlighted] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setSearched(query.trim()), 250)
    return () => clearTimeout(timer)
  }, [query])

  const { data = [], isPending, isPlaceholderData } = useAllSongs(searched || undefined)
  // Results of an earlier search must not be opened for what is typed now
  const stale = query.trim() !== searched || isPending || isPlaceholderData
  // Songs arrive newest first
  const songs = data.slice(0, searched ? LIMIT : RECENT)
  const active = Math.min(highlighted, songs.length - 1)

  const select = (song: Song) => {
    const href = `/dashboard/songs/${song.id}`
    // From one song to the next, Back should still leave the songs
    if (pathname.startsWith("/dashboard/songs/")) router.replace(href)
    else router.push(href)
    onClose()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      const step = event.key === "ArrowDown" ? 1 : -1
      if (songs.length) setHighlighted((active + step + songs.length) % songs.length)
    } else if (event.key === "Enter" && !stale && songs[active]) {
      event.preventDefault()
      select(songs[active])
    }
  }

  useEffect(() => {
    document.getElementById(`song-search-${active}`)?.scrollIntoView?.({ block: "nearest" })
  }, [active])

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="left-0 top-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:left-1/2 sm:top-[10vh] sm:h-auto sm:max-h-[70vh] sm:max-w-lg sm:-translate-x-1/2"
      >
        <DialogTitle className="sr-only">{t.songs.searchPlaceholder}</DialogTitle>
        <div className="border-b p-3 pr-12">
          <Input
            role="combobox"
            aria-expanded
            aria-controls="song-search-results"
            aria-activedescendant={songs[active] ? `song-search-${active}` : undefined}
            aria-label={t.songs.searchPlaceholder}
            placeholder={t.songs.searchPlaceholder}
            autoComplete="off"
            className="border-0 bg-transparent text-base shadow-none focus-visible:ring-0"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setHighlighted(0)
            }}
            onKeyDown={onKeyDown}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {!searched && songs.length > 0 && (
            <p className="px-2 py-1 text-xs text-muted-foreground">{t.songs.recentlyAdded}</p>
          )}
          <ul id="song-search-results" role="listbox">
            {songs.map((song, index) => (
              <li
                key={song.id}
                id={`song-search-${index}`}
                role="option"
                aria-selected={index === active}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md px-2 py-2",
                  index === active && "bg-accent text-accent-foreground"
                )}
                onMouseMove={() => setHighlighted(index)}
                onClick={() => select(song)}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{song.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {song.artist}
                    {song.ownership?.type === "team" && ` · ${song.ownership.teamName}`}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{song.key}</span>
              </li>
            ))}
          </ul>
          {stale && songs.length === 0 && (
            <div className="flex justify-center p-4">
              <Spinner />
            </div>
          )}
          {!stale && songs.length === 0 && (
            <p className="p-4 text-center text-sm text-muted-foreground">
              {searched
                ? t.songs.nothingMatches.replace("{query}", searched)
                : t.songs.emptyLibraryTitle}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
