"use client"

import { useCallback, useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { KeySelect, CifraClubImportDialog, CIFRACLUB_IMPORT_ENABLED } from "@/features/songs"
import type { CifraClubParsedSong } from "@/features/songs"
import { convertChordAboveLyricsBlocks } from "@/features/lyrics-editor/convert"
import { Textarea } from "@/components/ui/textarea"
import { MUSICAL_KEYS } from "@/lib/constants"
import { BPM_MAX, BPM_MIN } from "@/lib/bpm"
import { normalizeYouTubeUrl } from "@/lib/youtube"
import { Music4, X } from "lucide-react"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form"
import type { Song } from "@/types"
import type { AppContext } from "@/features/app-context"
import { BucketSelector, useAppContext } from "@/features/app-context"
import { useTranslation } from "@/hooks/use-translation"

type SongFormValues = {
  title: string
  artist: string
  key: string
  bpm: number
  lyrics: string
  youtubeUrl: string
}

/** The first chord of a song is usually its key. */
function guessKey(lyrics: string): string {
  const match = /\[([A-G][#b]?)(m(?!aj))?[^\]]*\]/.exec(lyrics)
  if (!match) return ""
  const key = `${match[1]}${match[2] ?? ""}`
  return (MUSICAL_KEYS as readonly string[]).includes(key) ? key : ""
}

interface SongDraftFormProps {
  song?: Song
  onClose: () => void
  onSave: (song: Song) => void | Promise<void>
  onChange?: (updates: Partial<Song>) => void
  autoFocus?: boolean
  selectedBucket?: AppContext | null
  onBucketChange?: (ctx: AppContext) => void
}

export function SongDraftForm({
  song,
  onClose,
  onSave,
  onChange,
  autoFocus = false,
  selectedBucket,
  onBucketChange
}: SongDraftFormProps) {
  const { t } = useTranslation()
  const { teams, context } = useAppContext()
  const userId = context?.userId ?? ""

  const songFormSchema = z.object({
    title: z
      .string()
      .min(1, t.validation.required.replace("{field}", t.validation.songTitle))
      .trim(),
    artist: z.string().trim(),
    key: z.string(),
    // 0 means "not set"
    bpm: z
      .number()
      .int()
      .refine((n) => n === 0 || n >= BPM_MIN, t.validation.minBpm.replace("{min}", String(BPM_MIN)))
      .max(BPM_MAX, t.validation.maxBpm.replace("{max}", String(BPM_MAX))),
    lyrics: z.string(),
    youtubeUrl: z
      .string()
      .trim()
      .refine((v) => !v || normalizeYouTubeUrl(v) !== null, t.validation.youtubeUrl)
  })

  const form = useForm<SongFormValues>({
    resolver: zodResolver(songFormSchema),
    defaultValues: {
      title: song?.title || "",
      artist: song?.artist || "",
      key: song?.key || "",
      bpm: song?.bpm || 0,
      lyrics: song?.lyrics || "",
      youtubeUrl: song?.youtubeUrl || ""
    }
  })

  const {
    formState: { isValid, isSubmitting }
  } = form

  // Notify parent of field changes for live preview
  useEffect(() => {
    // eslint-disable-next-line react-hooks/incompatible-library -- subscription form of watch() is the supported pattern here
    const subscription = form.watch((value) => {
      if (onChange) {
        onChange({
          title: value.title || "",
          artist: value.artist || "",
          key: value.key || "",
          bpm: value.bpm || 0
        })
      }
    })
    return () => subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChange])

  const [isImportOpen, setIsImportOpen] = useState(false)

  const handleImported = (imported: CifraClubParsedSong) => {
    const options = { shouldValidate: true, shouldDirty: true }
    form.setValue("title", imported.title, options)
    form.setValue("artist", imported.artist, options)
    form.setValue("key", imported.key, options)
    form.setValue("lyrics", imported.lyrics, options)
  }

  const buildSong = useCallback(
    (values: SongFormValues): Song => {
      const lyrics = convertChordAboveLyricsBlocks(values.lyrics).output
      return {
        id: song?.id?.startsWith("preview-")
          ? crypto.randomUUID()
          : song?.id || crypto.randomUUID(),
        title: values.title,
        artist: values.artist,
        key: values.key || guessKey(lyrics),
        bpm: values.bpm,
        lyrics: lyrics.trim() ? lyrics : undefined,
        youtubeUrl: normalizeYouTubeUrl(values.youtubeUrl) ?? undefined
      }
    },
    [song?.id]
  )

  const onSubmit = useCallback(
    async (values: SongFormValues) => {
      await onSave(buildSong(values))
    },
    [onSave, buildSong]
  )

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <div className="border-b p-4 md:p-6 flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-lg font-semibold">{t.songs.createSong}</h2>
          <p className="text-sm text-muted-foreground mt-1">{t.songs.enterSongDetails}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.songs.songTitle}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t.songs.songTitlePlaceholder}
                        {...field}
                        className="shadow-none"
                        autoFocus={autoFocus}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lyrics"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between gap-2">
                      <FormLabel>{t.songs.lyricsTitle}</FormLabel>
                      {CIFRACLUB_IMPORT_ENABLED && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => setIsImportOpen(true)}
                        >
                          <Music4 className="h-4 w-4" />
                          {t.songs.cifraImport.button}
                        </Button>
                      )}
                    </div>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={12}
                        placeholder={t.songs.lyricsInputPlaceholder}
                        className="min-h-48 font-mono text-base md:text-sm shadow-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <details className="space-y-4" open={Boolean(song?.artist || song?.youtubeUrl)}>
                <summary className="cursor-pointer py-2 text-sm font-medium text-muted-foreground">
                  {t.songs.details}
                </summary>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="artist"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t.songs.artist}</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={t.songs.artistPlaceholder}
                            {...field}
                            className="shadow-none"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="key"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t.songs.key}</FormLabel>
                        <FormControl>
                          <KeySelect
                            value={field.value}
                            onValueChange={field.onChange}
                            placeholder={t.songs.selectKey}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bpm"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t.songs.bpm}</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="—"
                            value={field.value || ""}
                            onChange={(e) => {
                              const num = parseInt(e.target.value, 10)
                              field.onChange(isNaN(num) ? 0 : num)
                            }}
                            onBlur={field.onBlur}
                            name={field.name}
                            ref={field.ref}
                            min={BPM_MIN}
                            max={BPM_MAX}
                            className="shadow-none"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="youtubeUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t.songs.youtubeUrl}</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="url"
                          placeholder={t.songs.youtubeUrlPlaceholder}
                          {...field}
                          // Save is disabled while invalid, so say why on leaving the field
                          onBlur={() => {
                            field.onBlur()
                            void form.trigger("youtubeUrl")
                          }}
                          className="shadow-none"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </details>

              {onBucketChange !== undefined && (
                <BucketSelector
                  value={selectedBucket ?? context}
                  onChange={onBucketChange}
                  userId={userId}
                  teams={teams}
                  label={t.songs.bucket}
                />
              )}
            </div>
          </div>

          {/* Footer - Action buttons */}
          <div className="border-t p-4 md:p-6 flex gap-3 justify-end shrink-0 bg-background">
            <Button type="button" variant="outline" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={!isValid || isSubmitting}>
              {isSubmitting ? t.common.saving : t.common.save}
            </Button>
          </div>
        </form>
      </Form>
      {isImportOpen && (
        <CifraClubImportDialog
          mode="create"
          open
          onOpenChange={setIsImportOpen}
          onImported={handleImported}
        />
      )}
    </div>
  )
}
