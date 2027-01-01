"use client"

import { soundingKeyOf } from "@/features/lyrics-editor"
import { useLocale } from "@/features/settings"
import { TagBadge } from "@/features/songs/lite"
import type { Song } from "@/features/songs/lite"
import { cn } from "@/lib/utils"

interface SharedSongRowProps {
  song: Song
  position: number
  /** What a signed-in musician chose for this song, over the song's own values */
  settings?: { transpose: number; capo: number }
  isLastOpened: boolean
  onOpen: () => void
  className?: string
}

/** A song in the setlist, with what a musician needs before it starts: key, tempo and capo. */
export function SharedSongRow({
  song,
  position,
  settings,
  isLastOpened,
  onOpen,
  className
}: SharedSongRowProps) {
  const { t } = useLocale()
  const capo = settings?.capo ?? song.capo ?? 0
  const details = [
    song.bpm > 0 && `${song.bpm} ${t.songs.bpm}`,
    capo > 0 && `${t.songs.capo} ${capo}`
  ].filter(Boolean)

  return (
    <button
      type="button"
      data-last-opened={isLastOpened || undefined}
      className={cn(
        "group flex min-h-16 w-full min-w-0 scroll-mt-20 scroll-mb-20 items-center gap-3 px-4 py-3 text-left transition-colors touch-manipulation hover:bg-muted/50 active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        isLastOpened && "bg-accent-playlists/10",
        className
      )}
      onClick={onOpen}
    >
      <span
        className={cn(
          "w-5 shrink-0 text-center text-sm tabular-nums text-muted-foreground transition-colors group-hover:text-accent-playlists",
          isLastOpened && "font-semibold text-accent-playlists"
        )}
      >
        {position}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium leading-snug line-clamp-2">{song.title}</span>
        <span className="mt-0.5 flex min-w-0 items-center text-sm text-muted-foreground">
          {song.artist && <span className="truncate">{song.artist}</span>}
          {details.map((detail, index) => (
            <span key={index} className="shrink-0 whitespace-pre tabular-nums">
              {(index > 0 || song.artist) && " · "}
              {detail}
            </span>
          ))}
        </span>
        {song.tags && song.tags.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {song.tags.map((tag) => (
              <TagBadge key={tag.id} tag={tag} />
            ))}
          </span>
        )}
      </span>
      {song.key && (
        <span className="min-w-9 shrink-0 rounded-md bg-(--chord)/10 px-2 py-1 text-center text-base font-semibold text-(--chord)">
          {soundingKeyOf(song.key, settings?.transpose ?? song.transpose ?? 0)}
        </span>
      )}
    </button>
  )
}
