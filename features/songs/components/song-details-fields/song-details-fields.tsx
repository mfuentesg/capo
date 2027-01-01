"use client"

import { useId, useState, type ComponentProps } from "react"
import { ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { KeySelect } from "@/features/songs/components/key-select"
import { useTranslation } from "@/hooks/use-translation"
import { normalizeYouTubeUrl } from "@/lib/youtube"
import type { Song } from "@/features/songs/types"

type Details = Pick<Song, "title" | "artist" | "key" | "bpm" | "youtubeUrl">

interface SongDetailsFieldsProps {
  song: Details
  onSave: (updates: Partial<Details>) => void
}

const MIN_BPM = 40
const MAX_BPM = 300

/** Holds what is being typed and hands it over on leaving the field. */
function CommitInput({
  label,
  value,
  parse,
  onCommit,
  normalize = (text) => text,
  errorMessage,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "id"> & {
  label: string
  value: string
  /** Returns false to reject the text, which restores the previous value */
  parse: (text: string) => boolean
  onCommit: (text: string) => void
  /** The form in which accepted text is saved */
  normalize?: (text: string) => string
  /** Keeps rejected text and shows this, instead of restoring the previous value */
  errorMessage?: string
}) {
  const id = useId()
  const [text, setText] = useState(value)

  const [isInvalid, setIsInvalid] = useState(false)

  const commit = () => {
    const typed = text.trim()
    const isValid = parse(typed)
    setIsInvalid(!isValid && Boolean(errorMessage))
    if (!isValid) {
      if (!errorMessage) setText(value)
      return
    }
    const next = normalize(typed)
    if (next !== typed) setText(next)
    if (next !== value) onCommit(next)
  }

  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Input
        {...props}
        id={id}
        value={text}
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? `${id}-error` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
      />
      {isInvalid && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  )
}

/** The song's details, edited in place next to its lyrics. */
export function SongDetailsFields({ song, onSave }: SongDetailsFieldsProps) {
  const { t } = useTranslation()
  const keyId = useId()

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[2fr_2fr_1fr_1fr]">
      <div className="col-span-2 sm:col-span-1">
        <CommitInput
          label={t.songs.songTitle}
          value={song.title}
          parse={(text) => text.length > 0}
          onCommit={(title) => onSave({ title })}
        />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <CommitInput
          label={t.songs.artist}
          value={song.artist}
          parse={() => true}
          onCommit={(artist) => onSave({ artist })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={keyId} className="text-xs text-muted-foreground">
          {t.songs.key}
        </Label>
        <KeySelect id={keyId} value={song.key} onValueChange={(key) => onSave({ key })} />
      </div>
      <CommitInput
        label={t.songs.bpm}
        type="number"
        inputMode="numeric"
        min={MIN_BPM}
        max={MAX_BPM}
        value={song.bpm > 0 ? String(song.bpm) : ""}
        parse={(text) =>
          Number.isInteger(Number(text)) && Number(text) >= MIN_BPM && Number(text) <= MAX_BPM
        }
        onCommit={(bpm) => onSave({ bpm: Number(bpm) })}
      />
      <div className="col-span-full flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <CommitInput
            label={t.songs.youtubeUrl}
            type="url"
            inputMode="url"
            value={song.youtubeUrl ?? ""}
            parse={(text) => !text || normalizeYouTubeUrl(text) !== null}
            normalize={(text) => normalizeYouTubeUrl(text) ?? ""}
            errorMessage={t.validation.youtubeUrl}
            onCommit={(youtubeUrl) => onSave({ youtubeUrl })}
          />
        </div>
        {song.youtubeUrl && (
          // Level with the input, below its label
          <Button asChild variant="outline" size="icon" className="mt-5 shrink-0">
            <a
              href={song.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.songs.openVideo}
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        )}
      </div>
    </div>
  )
}
