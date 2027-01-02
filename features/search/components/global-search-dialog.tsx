"use client"

import { useMemo, useState } from "react"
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
  Plus,
  SearchX,
  Settings,
  Users,
  X
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { DialogClose } from "@/components/ui/dialog"
import { EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { TeamIcon } from "@/components/ui/icon-picker"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useAppContext } from "@/features/app-context"
import { useAllPlaylists, type Playlist } from "@/features/playlists/lite"
import { useLocale } from "@/features/settings"
import { useAllSongs, useSongSearchTexts, type Song } from "@/features/songs/lite"
import { fold, indexSongText, matches, searchSongs } from "../utils/match"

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

const ACTIONS = [
  { id: "addSong", href: "/dashboard/songs?song=new" },
  { id: "addPlaylist", href: "/dashboard/playlists?playlist=new" }
] as const

const ITEM =
  "data-[selected=true]:bg-accent-songs/10 data-[selected=true]:text-foreground data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-accent-songs/50"
const TILE =
  "grid size-10 shrink-0 place-items-center rounded-lg border bg-background group-data-[selected=true]:border-accent-songs/50"
const META = "flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"

function EnterHint() {
  return (
    <CornerDownLeft
      aria-hidden
      className="mr-1 hidden size-4 shrink-0 text-muted-foreground sm:group-data-[selected=true]:block"
    />
  )
}

export function GlobalSearchDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const { teams } = useAppContext()
  const [query, setQuery] = useState("")
  const typed = query.trim()
  const [touch] = useState(() => window.matchMedia?.("(pointer: coarse)").matches ?? false)

  // Everything is matched here, as it is typed: no request stands between a key and its results
  const { data = [], isPending } = useAllSongs()
  const { data: texts, isPending: textsPending } = useSongSearchTexts()
  const index = useMemo(
    () => new Map(texts?.map((text) => [text.id, indexSongText(text.lyrics, text.notes)])),
    [texts]
  )
  const { data: allPlaylists = [] } = useAllPlaylists()
  // Songs arrive newest first
  const found = typed
    ? searchSongs(data, index, typed).slice(0, SONG_LIMIT)
    : data.slice(0, RECENT_SONGS).map((song) => ({ song, rank: 0, line: undefined }))
  const loading = isPending || (!!typed && textsPending)
  // Archived ones are only looked for by name, and go last
  const playlists = allPlaylists
    .filter((playlist) => (typed ? matches(fold(playlist.name), typed) : !playlist.archivedAt))
    .sort((a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt))
    .slice(0, typed ? PLAYLIST_LIMIT : RECENT_PLAYLISTS)
  const matchedTeams = typed ? teams.filter((team) => matches(fold(team.name), typed)) : []
  const actionTitles = { addSong: t.songs.addSong, addPlaylist: t.playlists.createPlaylist }
  const actions = ACTIONS.map((action) => ({ ...action, title: actionTitles[action.id] })).filter(
    (action) => !typed || matches(fold(`${action.title} ${t.search.keywords[action.id]}`), typed)
  )
  const pages = PAGES.map((page) => ({ ...page, title: t.nav[page.id] })).filter(
    (page) => !typed || matches(fold(`${page.title} ${t.search.keywords[page.id]}`), typed)
  )

  // A song found only by its lyrics goes after a playlist or page found by its name
  const songsFirst = !typed || found.some(({ rank }) => rank < 2)

  const values = [
    ...playlists.map((playlist) => `playlist:${playlist.id}`),
    ...matchedTeams.map((team) => `team:${team.id}`),
    ...actions.map((action) => `action:${action.id}`),
    ...pages.map((page) => `page:${page.id}`)
  ]
  const songValues = found.map(({ song }) => `song:${song.id}`)
  const ordered = songsFirst ? [...songValues, ...values] : [...values, ...songValues]

  // cmdk loses its selection when results arrive from the server: fall back to the first one
  const [picked, setPicked] = useState("")
  const selected = ordered.includes(picked) ? picked : (ordered[0] ?? "")

  const go = (href: string, replace = false) => {
    if (replace) router.replace(href)
    else router.push(href)
    onClose()
  }

  // From one song to the next, Back should still leave the songs
  const selectSong = (song: Song) =>
    go(`/dashboard/songs/${song.id}`, pathname.startsWith("/dashboard/songs/"))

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
    <span className="flex items-center gap-1.5">
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {title}
    </span>
  )

  const songGroup = found.length > 0 && (
    <CommandGroup
      key="songs"
      heading={typed ? heading(t.search.songs) : heading(t.songs.recentlyAdded, History)}
    >
      {found.map(({ song, line }) => (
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
            {line && <p className="truncate text-xs italic text-muted-foreground">{line}</p>}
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
              <p className="flex min-w-0 items-center gap-2 font-bold leading-tight">
                <span className="truncate">{playlist.name}</span>
                {playlist.archivedAt && (
                  <Badge variant="outline" className="shrink-0 font-normal text-muted-foreground">
                    {t.search.archived}
                  </Badge>
                )}
              </p>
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

  const linkItem = (value: string, href: string, icon: React.ReactNode, title: string) => (
    <CommandItem
      key={value}
      value={value}
      onSelect={() => go(href)}
      className={cn(ITEM, "min-h-12")}
    >
      <span className="grid size-10 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
      <EnterHint />
    </CommandItem>
  )

  const teamGroup = matchedTeams.length > 0 && (
    <CommandGroup key="teams" heading={heading(t.nav.teams, Users)}>
      {matchedTeams.map((team) =>
        linkItem(
          `team:${team.id}`,
          `/dashboard/teams/${team.id}`,
          <TeamIcon icon={team.icon} className="size-4" />,
          team.name
        )
      )}
    </CommandGroup>
  )

  const actionGroup = actions.length > 0 && (
    <CommandGroup key="actions" heading={heading(t.search.actions)}>
      {actions.map(({ id, href, title }) =>
        linkItem(`action:${id}`, href, <Plus aria-hidden className="size-4" />, title)
      )}
    </CommandGroup>
  )

  const pageGroup = pages.length > 0 && (
    <CommandGroup key="pages" heading={heading(t.search.goTo)}>
      {pages.map(({ id, href, icon: Icon, title }) =>
        linkItem(`page:${id}`, href, <Icon aria-hidden className="size-4" />, title)
      )}
    </CommandGroup>
  )
  return (
    <CommandDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t.search.placeholder}
      // Matching is done here, not by cmdk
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
        className="caret-accent-songs"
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
          className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-6 sm:w-auto sm:border sm:bg-background sm:px-1.5"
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
        {loading && ordered.length === 0 && (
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

        {!loading && (
          <CommandEmpty className="flex justify-center px-6 py-16">
            <EmptyHeader>
              <EmptyMedia
                variant="icon"
                className="bg-accent-songs/10 text-accent-songs ring-1 ring-accent-songs/20"
              >
                <SearchX />
              </EmptyMedia>
              <EmptyTitle className="text-base wrap-anywhere">
                {t.songs.nothingMatches.replace("{query}", typed)}
              </EmptyTitle>
              <EmptyDescription>{t.search.emptyDescription}</EmptyDescription>
            </EmptyHeader>
          </CommandEmpty>
        )}

        {songsFirst
          ? [songGroup, playlistGroup, teamGroup, actionGroup, pageGroup]
          : [playlistGroup, teamGroup, actionGroup, pageGroup, songGroup]}
      </CommandList>
    </CommandDialog>
  )
}
