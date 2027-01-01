"use client"

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react"
import { useUpsertUserPreferences } from "@/features/songs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  BookOpen,
  Music2,
  Music4,
  Type,
  Plus,
  Minus,
  Guitar,
  X,
  Eye,
  MoreVertical,
  Pencil,
  Check,
  Columns2,
  ChevronLeft,
  ChevronRight,
  Turtle,
  Rabbit,
  Zap,
  Share2,
  Wand2,
  SlidersHorizontal
} from "lucide-react"
import { useRouter } from "next/navigation"
import type { Song } from "@/types"
import type { CifraClubParsedSong } from "@/features/songs"
import {
  TagSelector,
  useSetSongTags,
  useTags,
  useCreateTag,
  CifraClubImportDialog,
  CIFRACLUB_IMPORT_ENABLED
} from "@/features/songs"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { useLyricsSettings } from "../hooks"
import { RenderedSong } from "./rendered-song"
import { CapoStepper } from "./capo-stepper"
import { soundingKeyOf } from "../utils/chord-spelling"
import { LazyChordProReference } from "./chordpro-reference-lazy"
import { LazySongEditor, preloadSongEditor } from "./song-editor"
import { useTranslation } from "@/hooks/use-translation"
import { useAutoSave } from "@/hooks/use-auto-save"
import { useAutoScroll } from "@/hooks/use-auto-scroll"
import { useWakeLock } from "@/hooks/use-wake-lock"
import { AutoScrollControls } from "./auto-scroll-controls"
import { SaveStatus } from "@/components/ui/save-status"
import { createOverlayIds } from "@/lib/ui/stable-overlay-ids"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { convertChordAboveLyricsBlocks } from "../utils/chordpro-converter"

const MIN_SCROLL_SPEED = 10
const MAX_SCROLL_SPEED = 300
const SCROLL_SPEED_STEP = 10
const DEFAULT_SCROLL_SPEED = 30
const BEATS_PER_LINE = 4

function buildShareText(lyrics: string, showChords: boolean, showLyrics: boolean): string {
  // Strip all ChordPro directives {…} and normalize blank lines
  const withoutDirectives = lyrics
    .replace(/\{[^}]*\}/g, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()

  if (!showChords) {
    // Lyrics only: strip [chord] markers
    return withoutDirectives.replace(/\[[^\]]*\]/g, "")
  }

  if (!showLyrics) {
    // Chords only: per line, extract chord names; keep plain text lines as-is
    return withoutDirectives
      .split("\n")
      .map((line) => {
        const chords = [...line.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])
        if (chords.length > 0) return chords.join("  ")
        return line.replace(/\[[^\]]*\]/g, "").trim()
      })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  }

  // Both visible: keep [chord] inline markers (standard ChordPro plain text)
  return withoutDirectives
}

export interface LyricsViewHandle {
  requestClose: () => void
}

interface LyricsViewProps {
  song: Song
  mode?: "page" | "panel"
  readOnly?: boolean
  onClose?: () => void
  /** Return a promise that rejects on failure so "Saved" is only shown once it is true */
  onSaveLyrics?: (lyrics: string, onSaved?: () => void) => void | Promise<unknown>
  isSaving?: boolean
  initialSettings?: { capo?: number; transpose?: number; fontSize?: number }
  onSettingsChange?: (settings: { capo: number; transpose: number; fontSize: number }) => void
  initialLyricsColumns?: 1 | 2
  onPrevSong?: () => void
  onNextSong?: () => void
  hasPrevSong?: boolean
  hasNextSong?: boolean
  songPosition?: { current: number; total: number }
  /** Offered at the end of the lyrics, where the hands are free again */
  nextSong?: Pick<Song, "title" | "artist" | "key" | "transpose">
  slideDirection?: "next" | "prev"
  actionsSlot?: React.ReactNode
  /** Fields for the song's title, key and so on, shown while editing */
  detailsSlot?: React.ReactNode
  initialEditing?: boolean
  /** For read-only surfaces that can send the user to the editor */
  onAddLyrics?: () => void
}

export const LyricsView = forwardRef<LyricsViewHandle, LyricsViewProps>(function LyricsView(
  {
    song,
    mode = "page",
    readOnly = false,
    onClose,
    onSaveLyrics,
    isSaving = false,
    initialSettings,
    onSettingsChange,
    initialLyricsColumns = 1,
    onPrevSong,
    onNextSong,
    hasPrevSong = false,
    hasNextSong = false,
    songPosition,
    nextSong,
    slideDirection,
    actionsSlot,
    detailsSlot,
    initialEditing = false,
    onAddLyrics
  }: LyricsViewProps,
  ref
) {
  const { t } = useTranslation()
  const router = useRouter()
  useWakeLock()
  const containerRef = useRef<HTMLDivElement>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const [isEditing, setIsEditing] = useState(initialEditing)
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [isReferenceOpen, setIsReferenceOpen] = useState(false)
  // Mounted from the first opening on, so its code is not fetched until someone asks for it
  const [hasOpenedReference, setHasOpenedReference] = useState(false)
  const openReference = () => {
    setHasOpenedReference(true)
    setIsReferenceOpen(true)
  }
  const [isCifraImportOpen, setIsCifraImportOpen] = useState(false)
  const [hasInitializedEditor, setHasInitializedEditor] = useState(initialEditing)
  const [editedLyrics, setEditedLyrics] = useState(song.lyrics || "")
  const [savedLyrics, setSavedLyrics] = useState(song.lyrics || "")
  const [editorResetKey, setEditorResetKey] = useState(0)
  // What the editor is loaded with. It must not follow saves: a finished save is older than
  // what is being typed, and giving it back replaces the text and moves the caret to the start
  const [editorContent, setEditorContent] = useState(song.lyrics || "")
  const [lyricsColumns, setLyricsColumnsState] = useState<1 | 2>(initialLyricsColumns)
  const [showChords, setShowChords] = useState(true)
  const [showLyrics, setShowLyrics] = useState(true)
  const { mutate: upsertPreferences } = useUpsertUserPreferences()
  const { mutate: setSongTags } = useSetSongTags(song.id)
  const { data: availableTags = [] } = useTags()
  const { mutateAsync: createTag } = useCreateTag()
  const [currentTags, setCurrentTags] = useState(song.tags ?? [])

  useEffect(() => {
    setCurrentTags(song.tags ?? [])
  }, [song.id, song.tags])

  const [scrollSpeed, setScrollSpeed] = useState(() =>
    song.bpm > 0 ? song.bpm : DEFAULT_SCROLL_SPEED
  )
  const {
    isScrolling,
    stop: stopAutoScroll,
    toggle: toggleAutoScroll
  } = useAutoScroll({
    speed: scrollSpeed,
    containerRef
  })

  const setLyricsColumns = useCallback(
    (value: 1 | 2) => {
      setLyricsColumnsState(value)
      upsertPreferences({ lyricsColumns: value })
    },
    [upsertPreferences]
  )

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose()
    } else {
      router.back()
    }
  }, [onClose, router])

  // The last text handed to onSaveLyrics, so leaving the view only sends what never was
  const lastSentRef = useRef(song.lyrics || "")
  const sentRef = useRef(new Set<string>())
  const sendLyrics = useCallback(
    async (lyrics: string) => {
      if (!onSaveLyrics) return
      lastSentRef.current = lyrics
      sentRef.current.add(lyrics)
      try {
        // The callback also covers a retry made from the error message
        await onSaveLyrics(lyrics, () => setSavedLyrics(lyrics))
      } catch (error) {
        lastSentRef.current = ""
        throw error
      }
    },
    [onSaveLyrics]
  )

  // Closing the view (or backgrounding the app) must not drop edits still waiting to auto-save
  const pendingEditRef = useRef({ isEditing, editedLyrics, sendLyrics })
  useEffect(() => {
    pendingEditRef.current = { isEditing, editedLyrics, sendLyrics }
  })
  useEffect(() => {
    const flush = () => {
      const pending = pendingEditRef.current
      if (!pending.isEditing || pending.editedLyrics === lastSentRef.current) return
      // The mutation reports its own failure
      pending.sendLyrics(pending.editedLyrics).catch(() => {})
    }
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush()
    }
    document.addEventListener("visibilitychange", flushWhenHidden)
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden)
      flush()
    }
  }, [])

  // A reload or closed tab cannot be relied on to finish a save, so the browser asks first
  const hasUnsavedText = isEditing && editedLyrics !== savedLyrics
  useEffect(() => {
    if (!hasUnsavedText) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [hasUnsavedText])

  // Someone else's edit. Shown at once, unless it would replace text still being typed
  const [remoteLyrics, setRemoteLyrics] = useState<string | null>(null)
  const seenLyricsRef = useRef(song.lyrics || "")
  const adoptLyrics = useCallback((lyrics: string) => {
    lastSentRef.current = lyrics
    setSavedLyrics(lyrics)
    setEditedLyrics(lyrics)
    setEditorContent(lyrics)
    setEditorResetKey((k) => k + 1)
    setRemoteLyrics(null)
  }, [])

  useEffect(() => {
    const incoming = song.lyrics || ""
    if (incoming === seenLyricsRef.current) return
    seenLyricsRef.current = incoming
    // Our own save coming back
    if (sentRef.current.has(incoming)) return
    if (isEditing && editedLyrics !== savedLyrics) setRemoteLyrics(incoming)
    else adoptLyrics(incoming)
    // Only a change of the incoming text matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.lyrics])

  // Auto-save lyrics while editing
  const { status: saveStatus } = useAutoSave(
    editedLyrics,
    async (lyrics) => {
      if (onSaveLyrics) {
        await sendLyrics(lyrics)
        setSavedLyrics(lyrics)
      }
    },
    { enabled: isEditing && editedLyrics !== savedLyrics && remoteLyrics === null }
  )

  // A retry can store the text after auto-save has given up on it
  const shownSaveStatus =
    saveStatus === "error" && editedLyrics === savedLyrics ? "saved" : saveStatus

  useImperativeHandle(ref, () => ({ requestClose: handleClose }), [handleClose])

  const settingsPopoverIds = createOverlayIds(`lyrics-settings-${song.id}`)
  const isPanel = mode === "panel"
  const TitleTag = isPanel ? "h2" : "h1"
  const canEdit = !readOnly

  // Only for people who can edit: the editor is by far the largest thing on this screen
  useEffect(() => {
    if (canEdit) preloadSongEditor()
  }, [canEdit])

  const { font, transpose, capo, hasModifications } = useLyricsSettings({
    songId: song.id,
    initialFontSize: initialSettings?.fontSize ?? song.fontSize,
    initialTranspose: initialSettings?.transpose ?? song.transpose,
    initialCapo: initialSettings?.capo ?? song.capo,
    onSettingsChange
  })

  const keyAt = (shift: number) => (song.key ? soundingKeyOf(song.key, shift) : "")
  const soundingKey = keyAt(transpose.value)

  const handleEdit = () => {
    if (!canEdit) return
    stopAutoScroll()
    setHasInitializedEditor(true)
    setIsEditing(true)
    setIsPreviewing(false)
    setEditedLyrics(savedLyrics)
    setEditorContent(savedLyrics)
    setEditorResetKey((k) => k + 1)
  }

  const handleSave = () => {
    sendLyrics(editedLyrics).catch(() => {})
    setSavedLyrics(editedLyrics)
    setRemoteLyrics(null)
    setIsEditing(false)
    setIsPreviewing(false)
  }

  const handleShapeChange = (lyrics: string) => {
    sendLyrics(lyrics).catch(() => {})
    setSavedLyrics(lyrics)
  }

  const handleLyricsChange = (value: string) => {
    if (!canEdit) return
    setEditedLyrics(value)
  }

  const handleBack = useCallback(() => {
    handleClose()
  }, [handleClose])

  const handleShare = useCallback(async () => {
    const text = buildShareText(savedLyrics, showChords, showLyrics)
    const header = [song.title, song.artist].filter(Boolean).join(" - ")
    const fullText = header ? `${header}\n\n${text}` : text

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: song.title, text: fullText })
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          toast.error(t.toasts.error)
        }
      }
    } else {
      try {
        await navigator.clipboard.writeText(fullText)
        toast.success(t.toasts.lyricsCopied)
      } catch {
        toast.error(t.toasts.error)
      }
    }
  }, [savedLyrics, showChords, showLyrics, song.title, song.artist, t.toasts])

  const handleParseChords = useCallback(() => {
    const { converted, output } = convertChordAboveLyricsBlocks(editedLyrics)
    if (converted) {
      setEditedLyrics(output)
      setEditorContent(output)
      setEditorResetKey((k) => k + 1)
      toast.success(t.toasts.lyricsConvertedToChordPro)
    } else {
      toast.info(t.songs.lyrics.parseChordsAlreadyChordPro)
    }
  }, [editedLyrics, t.toasts.lyricsConvertedToChordPro, t.songs.lyrics.parseChordsAlreadyChordPro])

  const handleCifraClubImport = useCallback(
    (result: CifraClubParsedSong) => {
      setEditedLyrics(result.lyrics)
      setEditorContent(result.lyrics)
      setEditorResetKey((k) => k + 1)
      toast.success(t.toasts.cifraImportSuccess)
    },
    [t.toasts.cifraImportSuccess]
  )

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (isEditing || (!onPrevSong && !onNextSong)) return
      const touch = e.touches[0]
      touchStartRef.current = { x: touch.clientX, y: touch.clientY }
    },
    [isEditing, onPrevSong, onNextSong]
  )

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (isEditing || !touchStartRef.current || (!onPrevSong && !onNextSong)) return
      const touch = e.changedTouches[0]
      const dx = touch.clientX - touchStartRef.current.x
      const dy = touch.clientY - touchStartRef.current.y
      touchStartRef.current = null
      // Only trigger if horizontal swipe dominates and exceeds threshold
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)) return
      if (dx < 0 && hasNextSong) onNextSong?.()
      else if (dx > 0 && hasPrevSong) onPrevSong?.()
    },
    [isEditing, onPrevSong, onNextSong, hasPrevSong, hasNextSong]
  )

  // Reset scroll position and stop auto-scroll when song changes
  useEffect(() => {
    if (containerRef.current) {
      const scrollContainer = containerRef.current.closest(".overflow-y-auto") || window
      scrollContainer.scrollTo({ top: 0 })
    }
    stopAutoScroll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id])

  // Infer scroll speed from actual content height, line count, and BPM
  useEffect(() => {
    if (song.bpm <= 0) {
      setScrollSpeed(DEFAULT_SCROLL_SPEED)
      return
    }
    const lines =
      (song.lyrics || "").split("\n").filter((l) => {
        const trimmed = l.trim()
        return trimmed.length > 0 && !trimmed.startsWith("{")
      }).length || 1

    const durationSec = (lines * BEATS_PER_LINE) / (song.bpm / 60)

    let scrollableHeight = 0
    if (containerRef.current) {
      const el = containerRef.current.closest(".overflow-y-auto")
      if (el instanceof HTMLElement) {
        scrollableHeight = el.scrollHeight - el.clientHeight
      }
    }
    if (scrollableHeight <= 0) {
      scrollableHeight = document.documentElement.scrollHeight - window.innerHeight
    }
    if (scrollableHeight <= 0) {
      scrollableHeight = lines * 30
    }

    const inferred = Math.round(scrollableHeight / durationSec)
    setScrollSpeed(Math.min(Math.max(inferred, MIN_SCROLL_SPEED), MAX_SCROLL_SPEED))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id])

  const settingsPopoverContent = (
    <div className="space-y-4">
      <div className="space-y-2">
        <h4 className="font-medium leading-none">{t.songs.lyrics.displaySettings}</h4>
        <p className="text-sm text-muted-foreground">{t.songs.lyrics.displaySettingsDescription}</p>
      </div>

      <Separator />

      {/* Font Size */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Type className="h-4 w-4" />
          <span className="text-sm font-medium">{t.songs.lyrics.fontSize}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={font.decrease} variant="outline" size="sm" disabled={font.isAtMin()}>
            <Minus className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md min-w-20 justify-center">
            <Type className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm font-medium">{font.value.toFixed(2)}</span>
          </div>
          <Button onClick={font.increase} variant="outline" size="sm" disabled={font.isAtMax()}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={font.reset}
            disabled={font.isAtDefault()}
            className="text-xs"
          >
            {t.songs.reset}
          </Button>
        </div>
      </div>

      <Separator />

      {/* Transpose */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Music2 className="h-4 w-4" />
          <span className="text-sm font-medium">{t.songs.transpose}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={transpose.decrease}
            variant="outline"
            size="sm"
            disabled={transpose.isAtMin()}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md min-w-20 justify-center">
            <Music2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm font-medium">{transpose.display()}</span>
            <span className="text-xs text-muted-foreground">{t.songs.semitones}</span>
          </div>
          <Button
            onClick={transpose.increase}
            variant="outline"
            size="sm"
            disabled={transpose.isAtMax()}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={transpose.reset}
            disabled={transpose.isAtDefault()}
            className="text-xs"
          >
            {t.songs.reset}
          </Button>
        </div>
      </div>

      <Separator />

      {/* Capo */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Guitar className="h-4 w-4" />
          <span className="text-sm font-medium">{t.songs.capo}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={capo.decrease} variant="outline" size="sm" disabled={capo.isAtMin()}>
            <Minus className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md min-w-20 justify-center">
            <Guitar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm font-medium">{capo.display()}</span>
          </div>
          <Button onClick={capo.increase} variant="outline" size="sm" disabled={capo.isAtMax()}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={capo.reset}
            disabled={capo.isAtDefault()}
            className="text-xs"
          >
            {t.songs.reset}
          </Button>
        </div>
      </div>

      <Separator />

      {/* Column Layout */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Columns2 className="h-4 w-4" />
          <span className="text-sm font-medium">{t.songs.lyrics.columnLayout}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => setLyricsColumns(1)}
            variant={lyricsColumns === 1 ? "default" : "outline"}
            size="sm"
            className="justify-center"
          >
            {t.songs.lyrics.oneColumn}
          </Button>
          <Button
            onClick={() => setLyricsColumns(2)}
            variant={lyricsColumns === 2 ? "default" : "outline"}
            size="sm"
            className="justify-center"
          >
            {t.songs.lyrics.twoColumns}
          </Button>
        </div>
      </div>

      <Separator />

      {/* Visibility */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4" />
          <span className="text-sm font-medium">{t.songs.lyrics.visibility}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => setShowChords((v) => !v)}
            variant={showChords ? "default" : "outline"}
            size="sm"
            className="justify-center gap-1.5"
          >
            <Guitar className="h-3.5 w-3.5" />
            {t.songs.lyrics.showChordsLabel}
          </Button>
          <Button
            onClick={() => setShowLyrics((v) => !v)}
            variant={showLyrics ? "default" : "outline"}
            size="sm"
            className="justify-center gap-1.5"
          >
            <Type className="h-3.5 w-3.5" />
            {t.songs.lyrics.showLyricsLabel}
          </Button>
        </div>
      </div>
    </div>
  )

  return (
    <div
      ref={containerRef}
      className={cn(
        "bg-card",
        isPanel ? "min-h-full" : "min-h-screen",
        slideDirection === "next" && "animate-in slide-in-from-right-4 fade-in-0 duration-200",
        slideDirection === "prev" && "animate-in slide-in-from-left-4 fade-in-0 duration-200"
      )}
    >
      {/* Header */}
      <div className="sticky top-0 z-10 border-b bg-card">
        <div className={cn("px-4 pt-2 pb-1", !isPanel && "container mx-auto")}>
          {/* Row 1: back button + song title */}
          <div className="flex items-center gap-1.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="h-8 w-8 shrink-0"
              aria-label={t.common.goBack}
            >
              {onClose ? <X className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            </Button>
            <TitleTag className="text-base font-semibold truncate min-w-0">{song.title}</TitleTag>
          </div>

          {/* Row 2: metadata (artist · key · bpm) on left, actions on right */}
          <div className="flex items-center gap-1 mt-0.5 pl-1">
            <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
              {song.artist && (
                <span className="text-xs text-muted-foreground truncate shrink">{song.artist}</span>
              )}
              {song.key && (
                <Badge variant="secondary" className="shrink-0 text-xs">
                  {transpose.isAtDefault() ? song.key : `${song.key} → ${soundingKey}`}
                </Badge>
              )}
              {song.bpm > 0 && (
                <Badge variant="outline" className="shrink-0 text-xs gap-1">
                  {song.bpm < 90 ? (
                    <Turtle className="h-3 w-3" />
                  ) : song.bpm <= 120 ? (
                    <Rabbit className="h-3 w-3" />
                  ) : (
                    <Zap className="h-3 w-3" />
                  )}
                  {song.bpm} {t.songs.bpm}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              {canEdit && isEditing ? (
                <>
                  <SaveStatus status={shownSaveStatus} className="mr-1" />
                  <div className="flex rounded-md border p-0.5">
                    {[false, true].map((preview) => (
                      <Button
                        key={String(preview)}
                        variant={isPreviewing === preview ? "secondary" : "ghost"}
                        size="sm"
                        className="h-7 px-2"
                        aria-pressed={isPreviewing === preview}
                        onClick={() => setIsPreviewing(preview)}
                      >
                        {preview ? t.songs.preview : t.songs.lyrics.editTab}
                      </Button>
                    ))}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        aria-label={t.songs.lyrics.editorTools}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={handleParseChords}>
                        <Wand2 className="h-4 w-4" />
                        {t.songs.lyrics.parseChords}
                      </DropdownMenuItem>
                      {CIFRACLUB_IMPORT_ENABLED && (
                        <DropdownMenuItem onSelect={() => setIsCifraImportOpen(true)}>
                          <Music4 className="h-4 w-4" />
                          {t.songs.lyrics.importFromCifraClub}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={openReference}>
                        <BookOpen className="h-4 w-4" />
                        {t.songs.lyrics.chordproReference}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 px-2.5"
                    onClick={handleSave}
                    aria-busy={isSaving}
                    aria-label={t.common.done}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span className="text-sm">{t.common.done}</span>
                  </Button>
                </>
              ) : (
                <>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9"
                      onClick={handleEdit}
                      aria-label={t.songs.editLyrics}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    onClick={handleShare}
                    aria-label={t.songs.shareLyrics}
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                  {actionsSlot}
                </>
              )}
            </div>
          </div>

          {capo.value > 0 && song.key && !isEditing && (
            <p className="pl-1 pt-0.5 text-xs text-muted-foreground">
              {t.songs.capoHint
                .replace("{key}", soundingKey)
                .replace("{shape}", keyAt(transpose.value - capo.value))
                .replace("{capo}", String(capo.value))}
            </p>
          )}

          {/* Row 3: tags + active settings chips inline */}
          <div className="pl-1 pb-1">
            <TagSelector
              readOnly={!canEdit}
              selectedTags={currentTags}
              availableTags={availableTags}
              onTagsChange={(tags) => {
                setCurrentTags(tags)
                setSongTags({ tagIds: tags.map((t) => t.id), tags })
              }}
              onCreateTag={(name, color) => createTag({ name, color })}
              appendContent={
                hasModifications() && !isEditing ? (
                  <>
                    {!transpose.isAtDefault() && (
                      <button
                        onClick={transpose.reset}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors"
                        aria-label={t.songs.reset}
                      >
                        <Music2 className="h-3 w-3" />
                        {t.songs.transpose} {transpose.display()}
                        <X className="h-2.5 w-2.5 opacity-70" />
                      </button>
                    )}
                    {!capo.isAtDefault() && (
                      <button
                        onClick={capo.reset}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-violet-500/10 text-violet-600 dark:text-violet-400 hover:bg-violet-500/20 transition-colors"
                        aria-label={t.songs.reset}
                      >
                        <Guitar className="h-3 w-3" />
                        {t.songs.capo} {capo.value}
                        <X className="h-2.5 w-2.5 opacity-70" />
                      </button>
                    )}
                    {!font.isAtDefault() && (
                      <button
                        onClick={font.reset}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-500 hover:bg-amber-500/20 transition-colors"
                        aria-label={t.songs.reset}
                      >
                        <Type className="h-3 w-3" />
                        {t.songs.lyrics.fontSize} {font.value.toFixed(2)}×
                        <X className="h-2.5 w-2.5 opacity-70" />
                      </button>
                    )}
                  </>
                ) : null
              }
            />
          </div>
        </div>
      </div>

      {/* Lyrics Content */}
      <div
        className={cn(
          "px-4 pt-6 pb-[calc(var(--bottom-nav,0px)+6rem)] sm:pt-8",
          !isPanel && "container mx-auto"
        )}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-full">
          <div className="max-w-5xl mx-auto">
            {isEditing && !isPreviewing && detailsSlot && <div className="mb-4">{detailsSlot}</div>}

            {isEditing && remoteLyrics !== null && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3"
              >
                <p className="flex-1 text-sm">{t.songs.lyrics.changedElsewhere}</p>
                <Button size="sm" variant="outline" onClick={() => adoptLyrics(remoteLyrics)}>
                  {t.songs.lyrics.useTheirVersion}
                </Button>
                <Button size="sm" onClick={() => setRemoteLyrics(null)}>
                  {t.songs.lyrics.keepMyVersion}
                </Button>
              </div>
            )}

            {isEditing && (
              <div className="mb-4">
                <h3 className="text-sm font-medium text-muted-foreground mb-2">
                  {isPreviewing ? t.songs.preview : t.songs.lyricsFormatInfo}
                </h3>
              </div>
            )}

            {(isPreviewing || !isEditing) && (
              <div
                className={cn(
                  isEditing && isPreviewing
                    ? "rounded-lg border bg-card p-4 md:p-6 overflow-hidden"
                    : "block"
                )}
              >
                <RenderedSong
                  lyrics={isEditing && isPreviewing ? editedLyrics : savedLyrics}
                  transpose={transpose.value}
                  capo={capo.value}
                  songKey={song.key}
                  fontSize={font.value}
                  columns={lyricsColumns}
                  showChords={showChords}
                  showLyrics={showLyrics}
                  onLyricsChange={
                    canEdit && onSaveLyrics && !isEditing ? handleShapeChange : undefined
                  }
                />
              </div>
            )}

            {!isEditing && !savedLyrics && (canEdit || onAddLyrics) && (
              <div className="flex justify-center">
                <Button onClick={canEdit ? handleEdit : onAddLyrics} className="gap-2">
                  <Plus className="h-4 w-4" />
                  {t.songs.addLyrics}
                </Button>
              </div>
            )}

            {!isEditing && hasNextSong && nextSong && onNextSong && (
              <button
                type="button"
                onClick={onNextSong}
                className="mt-10 flex min-h-16 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:bg-muted/50 active:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">
                    {t.playlistShare.nextSong}
                  </span>
                  <span className="block truncate text-base font-semibold">{nextSong.title}</span>
                  {nextSong.artist && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {nextSong.artist}
                    </span>
                  )}
                </span>
                {nextSong.key && (
                  <Badge variant="secondary" className="shrink-0 text-sm">
                    {soundingKeyOf(nextSong.key, nextSong.transpose ?? 0)}
                  </Badge>
                )}
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </button>
            )}

            {canEdit && hasInitializedEditor && (
              <div
                className={cn(
                  "rounded-lg border bg-card",
                  isEditing && !isPreviewing ? "block" : "hidden"
                )}
              >
                <LazySongEditor
                  key={editorResetKey}
                  content={editorContent}
                  onChange={handleLyricsChange}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating controls: one bar, so a phone keeps as many lines of lyrics in view as it can */}
      {!isEditing && (
        <div
          className={cn(
            "fixed bottom-[calc(var(--bottom-nav,0px)+0.5rem)] right-2 z-20 flex flex-wrap items-center rounded-2xl border bg-background px-1.5 py-1 shadow-lg sm:bottom-6 sm:right-4 sm:gap-1 sm:px-2 sm:py-1.5",
            (onPrevSong || onNextSong) && "left-2 justify-between sm:left-auto"
          )}
        >
          {(onPrevSong || onNextSong) && (
            <>
              <div className="flex items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-10"
                  onClick={onPrevSong}
                  disabled={!hasPrevSong}
                  aria-label={t.playlistShare.previousSong}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                {songPosition && (
                  <span className="min-w-7 text-center text-xs tabular-nums text-muted-foreground">
                    {songPosition.current}/{songPosition.total}
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-10"
                  onClick={onNextSong}
                  disabled={!hasNextSong}
                  aria-label={t.playlistShare.nextSong}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>
              <Separator orientation="vertical" className="h-4! max-[343px]:hidden" />
            </>
          )}
          <div className="flex items-center sm:gap-1">
            {!isScrolling && (
              <>
                <CapoStepper capo={capo} shapeKey={keyAt(transpose.value - capo.value)} />
                <Separator orientation="vertical" className="mx-0.5 hidden h-4 sm:block" />
              </>
            )}
            <AutoScrollControls
              isScrolling={isScrolling}
              onToggle={toggleAutoScroll}
              speed={scrollSpeed}
              onIncrease={() =>
                setScrollSpeed((s) => Math.min(s + SCROLL_SPEED_STEP, MAX_SCROLL_SPEED))
              }
              onDecrease={() =>
                setScrollSpeed((s) => Math.max(s - SCROLL_SPEED_STEP, MIN_SCROLL_SPEED))
              }
              isAtMin={scrollSpeed <= MIN_SCROLL_SPEED}
              isAtMax={scrollSpeed >= MAX_SCROLL_SPEED}
            />
            <Separator orientation="vertical" className="mx-0.5 hidden h-4 sm:block" />
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative h-10 w-10"
                  id={settingsPopoverIds.triggerId}
                  aria-controls={settingsPopoverIds.contentId}
                  aria-label={t.songs.lyrics.settings}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  {(hasModifications() || !showChords || !showLyrics) && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                side="top"
                align="end"
                className="w-auto max-h-[70dvh] overflow-y-auto"
                id={settingsPopoverIds.contentId}
                aria-labelledby={settingsPopoverIds.triggerId}
              >
                {settingsPopoverContent}
              </PopoverContent>
            </Popover>
          </div>
        </div>
      )}
      {hasOpenedReference && (
        <LazyChordProReference open={isReferenceOpen} onOpenChange={setIsReferenceOpen} />
      )}
      {CIFRACLUB_IMPORT_ENABLED && (
        <CifraClubImportDialog
          mode="replace-lyrics"
          hasExistingLyrics={editedLyrics.trim().length > 0}
          open={isCifraImportOpen}
          onOpenChange={setIsCifraImportOpen}
          onImported={handleCifraClubImport}
        />
      )}
    </div>
  )
})
