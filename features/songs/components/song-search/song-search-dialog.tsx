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
import { Spinner } from "@/components/ui/spinner"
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
      className="left-0 top-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col sm:left-1/2 sm:top-[10vh] sm:h-auto sm:max-h-[70vh] sm:max-w-lg sm:-translate-x-1/2"
      // The server does the searching, lyrics included
      commandProps={{ shouldFilter: false, loop: true }}
    >
      <CommandInput
        placeholder={t.songs.searchPlaceholder}
        value={query}
        onValueChange={setQuery}
      />
      <CommandList className="max-h-none min-h-0 flex-1">
        {stale && songs.length === 0 && (
          <div className="flex justify-center p-4">
            <Spinner />
          </div>
        )}
        {!stale && (
          <CommandEmpty>
            {searched
              ? t.songs.nothingMatches.replace("{query}", searched)
              : t.songs.emptyLibraryTitle}
          </CommandEmpty>
        )}
        {songs.length > 0 && (
          <CommandGroup heading={searched ? undefined : t.songs.recentlyAdded}>
            {songs.map((song) => (
              <CommandItem key={song.id} value={song.id} onSelect={() => select(song)}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{song.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {song.artist}
                    {song.ownership?.type === "team" && ` · ${song.ownership.teamName}`}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{song.key}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  )
}
