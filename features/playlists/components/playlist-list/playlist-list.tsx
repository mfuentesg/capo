"use client"

import { useMemo } from "react"
import { ListMusic } from "lucide-react"
import { PlaylistItem } from "../playlist-item"
import { Button } from "@/components/ui/button"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import type { Playlist } from "@/features/playlists/types"
import { useTranslation } from "@/hooks/use-translation"
import { useAppContext, useViewFilter } from "@/features/app-context"
import { getBucketColor } from "@/features/songs"
import type { SongOwnership } from "@/features/songs"

interface PlaylistListProps {
  playlists: Playlist[]
  searchQuery: string
  filterVisibility?: "all" | "public" | "private"
  selectedPlaylistId?: string | null
  isLoading?: boolean
  onCreate?: () => void
  onClearSearch?: () => void
  onSelectPlaylist: (playlist: Playlist) => void
  onArchivePlaylist?: (playlist: Playlist) => void
}

export function PlaylistSkeleton() {
  return (
    <div className="flex w-full items-center gap-3.5 rounded-xl bg-card px-4 py-3.5">
      <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-10" />
        </div>
      </div>
    </div>
  )
}

export function PlaylistList({
  playlists,
  searchQuery,
  filterVisibility = "all",
  selectedPlaylistId = null,
  isLoading = false,
  onCreate,
  onClearSearch,
  onSelectPlaylist,
  onArchivePlaylist
}: PlaylistListProps) {
  const { t } = useTranslation()
  const { teams } = useAppContext()
  const { viewFilter } = useViewFilter()
  const showBucketColors = viewFilter.type === "all"

  const filteredPlaylists = useMemo(() => {
    let filtered = playlists.filter((playlist) =>
      playlist.name.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Apply visibility filter
    if (filterVisibility === "public") {
      filtered = filtered.filter((playlist) => playlist.visibility === "public")
    } else if (filterVisibility === "private") {
      filtered = filtered.filter((playlist) => playlist.visibility === "private")
    }

    return filtered
  }, [searchQuery, playlists, filterVisibility])

  if (isLoading) {
    return (
      <div className="space-y-2.5 px-3 pt-4 lg:px-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <PlaylistSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (filteredPlaylists.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia
            variant="icon"
            className="bg-accent-playlists/10 text-accent-playlists ring-1 ring-accent-playlists/20"
          >
            <ListMusic />
          </EmptyMedia>
          <EmptyTitle>
            {searchQuery
              ? t.songs.nothingMatches.replace("{query}", searchQuery)
              : playlists.length === 0
                ? t.playlists.emptyTitle
                : t.playlists.noPlaylists}
          </EmptyTitle>
          <EmptyDescription>
            {playlists.length === 0 ? t.playlists.emptyDescription : t.common.tryDifferentSearch}
          </EmptyDescription>
        </EmptyHeader>
        {searchQuery
          ? onClearSearch && (
              <Button variant="outline" size="sm" onClick={onClearSearch}>
                {t.songs.clearSearch}
              </Button>
            )
          : playlists.length === 0 &&
            onCreate && (
              <Button size="sm" onClick={onCreate}>
                {t.playlists.createPlaylist}
              </Button>
            )}
      </Empty>
    )
  }

  const renderItem = (playlist: Playlist) => {
    let ownershipLabel: string | undefined
    let bucketColor: string | undefined

    let teamIcon: string | null = null

    if (showBucketColors && playlist.teamId) {
      const team = teams.find((t) => t.id === playlist.teamId)
      if (team) {
        const ownership: SongOwnership = {
          type: "team",
          teamId: team.id,
          teamName: team.name,
          teamIcon: team.icon ?? null
        }
        ownershipLabel = team.name.split(" ")[0]
        bucketColor = getBucketColor(ownership, teams)
        teamIcon = team.icon ?? null
      }
    }

    return (
      <PlaylistItem
        key={playlist.id}
        playlist={playlist}
        isSelected={selectedPlaylistId === playlist.id}
        ownershipLabel={ownershipLabel}
        bucketColor={bucketColor}
        teamIcon={teamIcon}
        onSelect={onSelectPlaylist}
        onArchive={onArchivePlaylist}
      />
    )
  }

  // What is coming first, the nearest at the top
  const now = new Date()
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
  // Archived ones stay out of the way, whatever their date
  const active = filteredPlaylists.filter((p) => !p.archivedAt)
  const archived = filteredPlaylists.filter((p) => p.archivedAt)
  const dated = active.filter((p) => p.date)
  const upcoming = dated
    .filter((p) => p.date! >= today)
    .sort((a, b) => a.date!.localeCompare(b.date!))
  const past = dated.filter((p) => p.date! < today).sort((a, b) => b.date!.localeCompare(a.date!))
  const undated = active.filter((p) => !p.date)
  // With one group there is nothing to tell apart
  const titled = [upcoming, undated, past].filter((group) => group.length > 0).length > 1
  const heading =
    "px-1 pt-4 pb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"

  return (
    <div className="px-3 pb-6 pt-1 lg:px-4">
      {upcoming.length > 0 && (
        <section className="space-y-2.5">
          {titled && <h2 className={heading}>{t.playlists.upcoming}</h2>}
          {upcoming.map(renderItem)}
        </section>
      )}
      {undated.length > 0 && (
        <section className="space-y-2.5">
          {titled && <h2 className={heading}>{t.playlists.undated}</h2>}
          {undated.map(renderItem)}
        </section>
      )}
      {past.length > 0 &&
        (titled ? (
          <details open={past.some((p) => p.id === selectedPlaylistId) || searchQuery !== ""}>
            <summary className={`${heading} cursor-pointer`}>
              {t.playlists.past} ({past.length})
            </summary>
            <div className="space-y-2.5">{past.map(renderItem)}</div>
          </details>
        ) : (
          <div className="space-y-2.5">{past.map(renderItem)}</div>
        ))}
      {archived.length > 0 && (
        <details open={archived.some((p) => p.id === selectedPlaylistId) || searchQuery !== ""}>
          <summary className={`${heading} cursor-pointer`}>
            {t.playlists.archivedGroup} ({archived.length})
          </summary>
          <div className="space-y-2.5">{archived.map(renderItem)}</div>
        </details>
      )}
    </div>
  )
}
