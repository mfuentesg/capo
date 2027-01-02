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
import {
  CornerDownLeft,
  Guitar,
  History,
  ListMusic,
  Mail,
  MessageSquare,
  Metronome,
  MicVocal,
  Music,
  SearchX,
  Settings,
  Users,
  X
} from "lucide-react"
import { DialogClose } from "@/components/ui/dialog"
import { EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { TeamIcon } from "@/components/ui/icon-picker"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useAppContext } from "@/features/app-context"
import { useAllPlaylists, type Playlist } from "@/features/playlists/lite"
import { useLocale } from "@/features/settings"
import { useAllSongs, type Song } from "@/features/songs/lite"

/** How many of each are listed before anything is typed, and once it is */
const RECENT_SONGS = 4
const RECENT_PLAYLISTS = 3
const SONG_LIMIT = 30
const PLAYLIST_LIMIT = 8

const PAGES = [
  { id: "songs", href: "/dashboard/songs", icon: Music },
  { id: "playlists", href: "/dashboard/playlists", icon: ListMusic },
  { id: "teams", href: "/dashboard/teams", icon: Users },
  { id: "chords", href: "/chords", icon: Guitar },
  { id: "settings", href: "/dashboard/settings", icon: Settings },
  { id: "invitations", href: "/dashboard/invitations", icon: Mail },
  { id: "feedback", href: "/dashboard/feedback", icon: MessageSquare }
] as const

/** Lowercase and without accents, so "cancion" finds "Canción" */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

/** Every typed word starts a word of the text */
const matches = (text: string, query: string) => {
  const words = fold(text).split(/\s+/)
  return fold(query)
    .split(/\s+/)
    .every((typed) => words.some((word) => word.startsWith(typed)))
}

const ITEM =
  "data-[selected=true]:bg-accent-songs/10 data-[selected=true]:text-foreground data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-accent-songs/50"
const TILE =
  "grid size-10 shrink-0 place-items-center rounded-lg border bg-background group-data-[selected=true]:border-accent-songs/50"
// The palettes' muted grey is unreadable here in several dark themes
const SOFT = "text-foreground/80"
const META = cn("flex min-w-0 items-center gap-1.5 text-xs", SOFT)

function EnterHint() {
  return (
    <CornerDownLeft
      aria-hidden
      className={cn("mr-1 hidden size-4 shrink-0 sm:group-data-[selected=true]:block", SOFT)}
    />
  )
}

export function GlobalSearchDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const { teams } = useAppContext()
  const [query, setQuery] = useState("")
  const [searched, setSearched] = useState("")
  const typed = query.trim()
  const [touch] = useState(() => window.matchMedia?.("(pointer: coarse)").matches ?? false)

  useEffect(() => {
    const timer = setTimeout(() => setSearched(query.trim()), 250)
    return () => clearTimeout(timer)
  }, [query])

  const { data = [], isPending, isPlaceholderData } = useAllSongs(searched || undefined)
  const { data: allPlaylists = [] } = useAllPlaylists()
  // Results of an earlier search must not be opened for what is typed now
  const stale = typed !== searched || isPending || isPlaceholderData
  // Songs arrive newest first
  const songs = data.slice(0, searched ? SONG_LIMIT : RECENT_SONGS)

  // Playlists and pages are already here: they are matched as the query is typed
  const playlists = allPlaylists
    .filter((playlist) => !playlist.archivedAt && (!typed || matches(playlist.name, typed)))
    .slice(0, typed ? PLAYLIST_LIMIT : RECENT_PLAYLISTS)
  const pages = PAGES.map((page) => ({ ...page, title: t.nav[page.id] })).filter(
    (page) => !typed || matches(`${page.title} ${t.search.keywords[page.id]}`, typed)
  )

  // A song found only by its lyrics goes after a playlist or page found by its name
  const songsFirst =
    !typed || stale || songs.some((song) => matches(`${song.title} ${song.artist}`, typed))

  const values = [
    ...playlists.map((playlist) => `playlist:${playlist.id}`),
    ...pages.map((page) => `page:${page.id}`)
  ]
  const songValues = songs.map((song) => `song:${song.id}`)
  const ordered = songsFirst ? [...songValues, ...values] : [...values, ...songValues]

  // cmdk loses its selection when results arrive from the server: fall back to the first one
  const [picked, setPicked] = useState("")
  const selected = ordered.includes(picked) ? picked : (ordered[0] ?? "")

  const go = (href: string, replace = false) => {
    if (replace) router.replace(href)
    else router.push(href)
    onClose()
  }

  const selectSong = (song: Song) => {
    if (stale) return
    // From one song to the next, Back should still leave the songs
    go(`/dashboard/songs/${song.id}`, pathname.startsWith("/dashboard/songs/"))
  }

  const playlistDetails = (playlist: Playlist) => ({
    date:
      playlist.date &&
      new Date(`${playlist.date.slice(0, 10)}T00:00:00`).toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric"
      }),
    count:
      playlist.songs.length === 1
        ? t.search.oneSong
        : t.search.songCount.replace("{count}", String(playlist.songs.length)),
    team: teams.find((team) => team.id === playlist.teamId)
  })

  const heading = (title: string, Icon?: typeof History) => (
    <span className={cn("flex items-center gap-1.5", SOFT)}>
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {title}
    </span>
  )

  const songGroup = songs.length > 0 && (
    <CommandGroup
      key="songs"
      heading={typed ? heading(t.search.songs) : heading(t.songs.recentlyAdded, History)}
      // Delayed, so a fast answer does not flicker
      className={cn("transition-opacity", stale && "opacity-50 delay-150")}
    >
      {songs.map((song) => (
        <CommandItem
          key={song.id}
          value={`song:${song.id}`}
          onSelect={() => selectSong(song)}
          className={ITEM}
        >
          <span className={cn(TILE, "font-mono text-sm font-semibold")}>
            {song.key || <Music className="size-4" />}
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="truncate font-bold leading-tight">{song.title}</p>
            <div className={META}>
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
          <EnterHint />
        </CommandItem>
      ))}
    </CommandGroup>
  )

  const playlistGroup = playlists.length > 0 && (
    <CommandGroup key="playlists" heading={heading(t.search.playlists, ListMusic)}>
      {playlists.map((playlist) => {
        const { date, count, team } = playlistDetails(playlist)
        return (
          <CommandItem
            key={playlist.id}
            value={`playlist:${playlist.id}`}
            // Another playlist over an open one is not a new step for Back
            onSelect={() =>
              go(
                `/dashboard/playlists?playlist=${playlist.id}`,
                pathname === "/dashboard/playlists" && window.location.search.includes("playlist=")
              )
            }
            className={ITEM}
          >
            <span className={TILE}>
              <ListMusic aria-hidden className="size-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="truncate font-bold leading-tight">{playlist.name}</p>
              <div className={META}>
                {date && <span className="shrink-0">{date} ·</span>}
                <span className="shrink-0">{count}</span>
                {team && (
                  <span className="inline-flex min-w-0 items-center gap-1">
                    ·
                    <TeamIcon icon={team.icon} className="size-3 shrink-0" />
                    <span className="truncate">{team.name}</span>
                  </span>
                )}
              </div>
            </div>
            <EnterHint />
          </CommandItem>
        )
      })}
    </CommandGroup>
  )

  const pageGroup = pages.length > 0 && (
    <CommandGroup key="pages" heading={heading(t.search.goTo)}>
      {pages.map(({ id, href, icon: Icon, title }) => (
        <CommandItem
          key={id}
          value={`page:${id}`}
          onSelect={() => go(href)}
          className={cn(ITEM, "min-h-12")}
        >
          <span className="grid size-10 shrink-0 place-items-center">
            <Icon aria-hidden className="size-4" />
          </span>
          <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
          <EnterHint />
        </CommandItem>
      ))}
    </CommandGroup>
  )

  return (
    <CommandDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t.search.placeholder}
      // The server searches the songs, lyrics included, and the rest is matched here
      commandProps={{
        shouldFilter: false,
        loop: true,
        value: selected,
        onValueChange: setPicked,
        // cmdk focuses the field whenever the selection moves: a finger sliding over the rows
        // would keep bringing the keyboard back
        disablePointerSelection: touch
      }}
    >
      <CommandInput
        className="caret-accent-songs placeholder:text-foreground/60"
        placeholder={t.search.placeholder}
        value={query}
        onValueChange={(value) => {
          setQuery(value)
          setPicked("")
        }}
      >
        <DialogClose
          aria-label={t.common.close}
          // Inside cmdk, Enter would open the selected result instead of closing
          onKeyDown={(event) => event.key === "Enter" && event.stopPropagation()}
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-6 sm:w-auto sm:border sm:bg-background sm:px-1.5",
            SOFT
          )}
        >
          <X className="size-5 sm:hidden" />
          <kbd className="hidden font-mono text-xs sm:block">esc</kbd>
        </DialogClose>
      </CommandInput>

      <CommandList
        className="max-h-none min-h-0 flex-1 pb-[env(safe-area-inset-bottom)]"
        // Scrolling the results puts the keyboard away, so more of them fit
        onTouchMove={() => {
          if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
        }}
      >
        {stale && ordered.length === 0 && (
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
                <SearchX />
              </EmptyMedia>
              <EmptyTitle className="text-base wrap-anywhere">
                {t.songs.nothingMatches.replace("{query}", searched)}
              </EmptyTitle>
              <EmptyDescription className={SOFT}>{t.search.emptyDescription}</EmptyDescription>
            </EmptyHeader>
          </CommandEmpty>
        )}

        {songsFirst ? [songGroup, playlistGroup, pageGroup] : [playlistGroup, pageGroup, songGroup]}
      </CommandList>
    </CommandDialog>
  )
}
