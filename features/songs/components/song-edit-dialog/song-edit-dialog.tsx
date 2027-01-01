"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { KeySelect } from "@/features/songs/components/key-select"
import { TagSelector } from "../tag-selector"
import { useTranslation } from "@/hooks/use-translation"
import { normalizeYouTubeUrl } from "@/lib/youtube"
import { Tag } from "lucide-react"
import type { Song, SongTag } from "../../types"
import { useTags, useCreateTag, useDeleteTag, useSetSongTags } from "../../hooks/use-tags"
import { songsKeys } from "../../hooks/query-keys"
import type { Song as SongFull } from "@/types"

type SongEditFormValues = {
  title: string
  artist: string
  key: string
  bpm: number
  youtubeUrl: string
}

interface SongEditDialogProps {
  song: Song
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: (songId: string, updates: Partial<Song>) => void
}

export function SongEditDialog({ song, open, onOpenChange, onUpdate }: SongEditDialogProps) {
  const { t } = useTranslation()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.songs.editDetails}</DialogTitle>
        </DialogHeader>
        {/* Unmounted while closed: cancelled edits and old values never come back */}
        <SongEditForm song={song} onOpenChange={onOpenChange} onUpdate={onUpdate} />
      </DialogContent>
    </Dialog>
  )
}

function SongEditForm({ song, onOpenChange, onUpdate }: Omit<SongEditDialogProps, "open">) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data: availableTags = [] } = useTags()
  const { mutateAsync: createTag } = useCreateTag()
  const { mutate: deleteTag } = useDeleteTag()
  const { mutate: setSongTags } = useSetSongTags(song.id)
  // Read the latest tags from the cache: the prop may lag behind the panel's TagSelector
  const [initialTags] = useState<SongTag[]>(() => {
    const cached = queryClient.getQueriesData<SongFull[]>({ queryKey: songsKeys.lists() })
    for (const [, data] of cached) {
      if (!Array.isArray(data)) continue
      const found = data.find((s) => s.id === song.id)
      if (found?.tags) return found.tags
    }
    return song.tags ?? []
  })
  const [localTags, setLocalTags] = useState(initialTags)

  const schema = z.object({
    title: z
      .string()
      .min(1, t.validation.required.replace("{field}", t.validation.songTitle))
      .trim(),
    artist: z.string().trim(),
    key: z.string().min(1, t.validation.required.replace("{field}", t.validation.key)),
    bpm: z
      .number()
      .int()
      .min(40, t.validation.minBpm.replace("{min}", "40"))
      .max(300, t.validation.maxBpm.replace("{max}", "300")),
    youtubeUrl: z
      .string()
      .trim()
      .refine((v) => !v || normalizeYouTubeUrl(v) !== null, t.validation.youtubeUrl)
  })

  const form = useForm<SongEditFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: song.title,
      artist: song.artist,
      key: song.key,
      bpm: song.bpm ?? 120,
      youtubeUrl: song.youtubeUrl ?? ""
    }
  })

  const onSubmit = (values: SongEditFormValues) => {
    const { youtubeUrl, ...details } = values
    const link = normalizeYouTubeUrl(youtubeUrl) ?? ""
    // Sent only when it changed, so a list that lacks the link can never erase it
    const isSameLink = link === (song.youtubeUrl ?? "")
    onUpdate(song.id, isSameLink ? details : { ...details, youtubeUrl: link })
    const tagIds = localTags.map((t) => t.id)
    const isSameTags =
      tagIds.length === initialTags.length && initialTags.every((t) => tagIds.includes(t.id))
    if (!isSameTags) setSongTags({ tagIds, tags: localTags })
    onOpenChange(false)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <div className="space-y-4 py-2">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.songs.songTitle}</FormLabel>
                <FormControl>
                  <Input placeholder={t.songs.songTitlePlaceholder} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="artist"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.songs.artist}</FormLabel>
                <FormControl>
                  <Input placeholder={t.songs.artistPlaceholder} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid grid-cols-2 gap-3">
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
                      className="w-full"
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
                      inputMode="numeric"
                      min="40"
                      max="300"
                      value={field.value || ""}
                      onChange={(e) => {
                        const num = parseInt(e.target.value, 10)
                        field.onChange(isNaN(num) ? 0 : num)
                      }}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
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
                  <Input inputMode="url" placeholder={t.songs.youtubeUrlPlaceholder} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-sm font-medium">
              <Tag className="h-3.5 w-3.5" />
              {t.songs.tags.title}
            </span>
            <TagSelector
              selectedTags={localTags}
              availableTags={availableTags}
              onTagsChange={setLocalTags}
              onCreateTag={(name, color) => createTag({ name, color })}
              onDeleteTag={(tagId) => deleteTag(tagId)}
            />
          </div>
        </div>
        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t.common.save}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}
