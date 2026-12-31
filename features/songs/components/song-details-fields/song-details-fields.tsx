"use client"

import { useId, useState, type ComponentProps } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { KeySelect } from "@/features/songs/components/key-select"
import { useTranslation } from "@/hooks/use-translation"
import type { Song } from "@/features/songs/types"

type Details = Pick<Song, "title" | "artist" | "key" | "bpm">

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
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "id"> & {
  label: string
  value: string
  /** Returns false to reject the text, which restores the previous value */
  parse: (text: string) => boolean
  onCommit: (text: string) => void
}) {
  const id = useId()
  const [text, setText] = useState(value)

  const commit = () => {
    const next = text.trim()
    if (!parse(next)) setText(value)
    else if (next !== value) onCommit(next)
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
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
      />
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
    </div>
  )
}
