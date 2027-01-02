"use client"

import { memo } from "react"
import { Calendar, Music3, Lock, Globe, Users, Archive } from "lucide-react"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import type { Playlist } from "@/features/playlists/types"
import { useTranslation } from "@/hooks/use-translation"
import { formatShortDate } from "@/lib/utils"
import { cn } from "@/lib/utils"
import { createOverlayIds } from "@/lib/ui/stable-overlay-ids"
import { TeamIcon } from "@/components/ui/icon-picker"

interface PlaylistItemProps {
  playlist: Playlist
  isSelected: boolean
  onSelect: (playlist: Playlist) => void
  onArchive?: (playlist: Playlist) => void
  ownershipLabel?: string
  bucketColor?: string
  teamIcon?: string | null
}

export const PlaylistItem = memo(function PlaylistItem({
  playlist,
  isSelected,
  onSelect,
  onArchive,
  ownershipLabel,
  bucketColor,
  teamIcon
}: PlaylistItemProps) {
  const { t, locale } = useTranslation()
  const privateTooltipIds = createOverlayIds(`playlist-private-tooltip-${playlist.id}`)
  const publicTooltipIds = createOverlayIds(`playlist-public-tooltip-${playlist.id}`)

  const accent = bucketColor ?? "var(--color-accent-playlists)"

  return (
    <div
      onClick={() => onSelect(playlist)}
      className={cn(
        "relative flex w-full items-center gap-3.5 rounded-xl px-4 py-3.5 cursor-pointer touch-manipulation transition-colors",
        isSelected
          ? "bg-accent-playlists/10 ring-2 ring-accent-playlists/40"
          : "bg-card hover:bg-muted"
      )}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        style={{ color: accent, background: `color-mix(in oklch, ${accent} 14%, transparent)` }}
      >
        {ownershipLabel && bucketColor ? (
          <span title={ownershipLabel}>
            {teamIcon ? (
              <TeamIcon data-testid="ownership-dot" icon={teamIcon} className="h-4 w-4" />
            ) : (
              <span
                data-testid="ownership-dot"
                className="block h-2 w-2 rounded-full"
                style={{ background: bucketColor }}
              />
            )}
            <span className="sr-only">{ownershipLabel}</span>
          </span>
        ) : (
          <Music3 className="h-4 w-4" />
        )}
      </span>

      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex flex-1 min-w-0 items-center gap-2">
          <p className="text-[15px] leading-5 font-semibold truncate">{playlist.name}</p>
          {playlist.visibility === "private" && (
            <Tooltip>
              <TooltipTrigger
                asChild
                id={privateTooltipIds.triggerId}
                aria-describedby={privateTooltipIds.contentId}
              >
                <Lock className="h-3 w-3 text-muted-foreground shrink-0" />
              </TooltipTrigger>
              <TooltipContent id={privateTooltipIds.contentId}>
                <p>{t.playlistItem.privatePlaylist}</p>
              </TooltipContent>
            </Tooltip>
          )}
          {playlist.visibility === "public" && (
            <Tooltip>
              <TooltipTrigger
                asChild
                id={publicTooltipIds.triggerId}
                aria-describedby={publicTooltipIds.contentId}
              >
                <div className="flex items-center gap-0.5 shrink-0">
                  <Globe className="h-3 w-3 text-muted-foreground" />
                  {playlist.allowGuestEditing && (
                    <Users className="h-3 w-3 text-muted-foreground" />
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent id={publicTooltipIds.contentId}>
                <p>
                  {playlist.allowGuestEditing
                    ? t.playlistItem.publicGuestEditing
                    : t.playlistItem.publicViewOnly}
                </p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground tabular-nums">
          {playlist.date && (
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formatShortDate(playlist.date, locale)}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Music3 className="h-3 w-3" />
            {playlist.songs.length}
          </span>
        </div>
      </div>

      {onArchive && (
        <button
          type="button"
          aria-label={playlist.archivedAt ? t.playlists.unarchive : t.playlists.archive}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            onArchive(playlist)
          }}
          className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground/60 hover:text-foreground hover:bg-muted transition-colors active:scale-90 touch-manipulation"
        >
          <Archive className="h-4 w-4" />
        </button>
      )}
    </div>
  )
})
