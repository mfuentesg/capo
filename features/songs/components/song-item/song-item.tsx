"use client"
import { memo } from "react"
import { Check, Plus } from "lucide-react"
import { FrequencyBadge, type FrequencyBadgeInfo } from "@/components/frequency-badge"
import { useTranslation } from "@/hooks/use-translation"
import { cn } from "@/lib/utils"
import { TeamIcon } from "@/components/ui/icon-picker"
import type { Song } from "@/features/songs/types"
import { TagBadge } from "../tag-badge"

interface SongItemProps {
  song: Song
  isSelected: boolean
  isInCart: boolean
  isDisabled?: boolean
  isPreview?: boolean
  bucketColor?: string
  frequency?: FrequencyBadgeInfo
  onSelect: (song: Song) => void
  onToggleCart: (song: Song) => void
}

export const SongItem = memo(function SongItem({
  song,
  isSelected,
  isInCart,
  isDisabled = false,
  isPreview = false,
  bucketColor,
  frequency,
  onSelect,
  onToggleCart
}: SongItemProps) {
  const { t } = useTranslation()
  const ownershipLabel =
    song.ownership?.type === "personal"
      ? t.common.me
      : song.ownership?.type === "team"
        ? song.ownership.teamName
        : null

  const teamIcon = song.ownership?.type === "team" ? (song.ownership.teamIcon ?? null) : null

  return (
    <div
      onClick={() => !isDisabled && onSelect(song)}
      className={cn(
        "relative group flex items-center gap-3 rounded-xl p-3 overflow-hidden touch-manipulation shadow-sm transition",
        isPreview
          ? "bg-muted cursor-default"
          : isSelected && !isDisabled
            ? "bg-accent-songs/8 shadow-md ring-2 ring-accent-songs/50 cursor-pointer"
            : "bg-card hover:shadow-md hover:-translate-y-px cursor-pointer",
        isDisabled && "opacity-50 cursor-not-allowed"
      )}
    >
      {/* Left icon badge — tapping toggles playlist cart */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (!isDisabled) onToggleCart(song)
        }}
        disabled={isDisabled}
        aria-pressed={isInCart}
        aria-label={`${isInCart ? t.songs.removeFromSelection : t.songs.addToSelection}: ${song.title}`}
        title={isInCart ? t.songs.removeFromSelection : t.songs.addToSelection}
        className={cn(
          "relative z-10 shrink-0 h-10 w-10 rounded-full flex items-center justify-center border transition-colors active:scale-90",
          isInCart
            ? "border-transparent bg-accent-playlists text-white"
            : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
          isDisabled && "cursor-not-allowed"
        )}
      >
        {isInCart ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="min-w-0 truncate text-sm font-bold leading-tight">
            {/* The stretched pseudo-element makes the whole row the button's target */}
            <button
              type="button"
              disabled={isDisabled}
              aria-current={isSelected || undefined}
              className="max-w-full truncate text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              onClick={(e) => {
                e.stopPropagation()
                onSelect(song)
              }}
            >
              {song.title}
            </button>
          </h4>
          <span className="shrink-0 font-mono text-sm font-semibold">{song.key}</span>
        </div>

        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {song.artist && <p className="truncate">{song.artist}</p>}
          {song.bpm > 0 && (
            <span className="shrink-0">
              {song.artist && "· "}
              {song.bpm} BPM
            </span>
          )}
          {ownershipLabel && bucketColor && (
            <span className="inline-flex min-w-0 max-w-[40%] items-center gap-1">
              {(song.artist || song.bpm > 0) && "·"}
              {teamIcon ? (
                <TeamIcon
                  data-testid="ownership-dot"
                  icon={teamIcon}
                  className="h-3 w-3 shrink-0"
                />
              ) : (
                <span
                  data-testid="ownership-dot"
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ background: bucketColor }}
                />
              )}
              <span className="truncate">{ownershipLabel}</span>
            </span>
          )}
        </div>

        {(frequency || Boolean(song.tags?.length)) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {frequency && <FrequencyBadge frequency={frequency} />}
            {song.tags?.map((tag) => (
              <TagBadge key={tag.id} tag={tag} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
})
