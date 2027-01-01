"use client"

import { useCallback, useEffect, useMemo, useRef } from "react"
import CodeMirror from "@uiw/react-codemirror"
import type { ReactCodeMirrorRef } from "@uiw/react-codemirror"
import { EditorView } from "@codemirror/view"
import { useTheme } from "next-themes"
import { catppuccinLatte, catppuccinMocha } from "@catppuccin/codemirror"
import { toast } from "sonner"
import { useTranslation } from "@/hooks/use-translation"
import { chordProExtensions } from "../utils/chordpro-lang"
import { pasteConvertExtension } from "../utils/paste-convert-extension"
import { shiftLyricsChords } from "../utils/shift-chords"
import { wrapWithSection } from "../utils/section-wrap"
import type { SectionType } from "../utils/section-wrap"
import { SectionWrapToolbar } from "./section-wrap-toolbar"

interface Props {
  content: string
  onChange?(value: string): void
}

const editorStyle = EditorView.theme({
  "&": {
    fontSize: "16px",
    fontFamily: "var(--font-geist-mono), ui-monospace, monospace"
  },
  ".cm-line": {
    lineHeight: "1.6"
  }
})

const baseExtensions = [...chordProExtensions(), EditorView.lineWrapping, editorStyle]

// CodeMirror rebuilds all its extensions whenever one of its props changes identity, so
// everything handed to it has to stay the same between renders
const basicSetup = {
  lineNumbers: false,
  foldGutter: false,
  highlightActiveLine: false,
  autocompletion: false
}

export default function SongEditorImpl({ content, onChange }: Props) {
  const { resolvedTheme } = useTheme()
  const { t } = useTranslation()
  const editorRef = useRef<ReactCodeMirrorRef>(null)

  const extensions = useMemo(
    () => [
      ...baseExtensions,
      pasteConvertExtension({
        onConversion: (_, undo) =>
          toast.success(t.toasts.lyricsConvertedToChordPro, {
            action: { label: t.common.undo, onClick: undo }
          })
      })
    ],
    [t.toasts.lyricsConvertedToChordPro, t.common.undo]
  )

  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  const handleChange = useCallback((value: string) => onChangeRef.current?.(value), [])

  // Section directives sit on lines of their own, so whole lines are wrapped: the selected
  // ones, or the one with the caret
  const handleWrap = useCallback((sectionType: SectionType) => {
    const view = editorRef.current?.view
    if (!view) return

    const { doc, selection } = view.state
    const { from, to } = selection.main
    const first = doc.lineAt(from)
    let last = doc.lineAt(to)
    // A selection reaching only the start of a line does not include it
    if (to > from && to === last.from) last = doc.line(last.number - 1)

    const text = doc.sliceString(first.from, last.to)
    const insert = wrapWithSection(text, sectionType, doc.toString())
    view.dispatch({
      changes: { from: first.from, to: last.to, insert },
      // Inside the section: where the next words go
      selection: { anchor: first.from + insert.lastIndexOf("\n") }
    })
    view.focus()
  }, [])

  // Rewrites the chords in the selection (or the whole text) in the stored lyrics.
  // Does not touch the song's key, capo or transpose settings.
  const handleShift = useCallback((semitones: number) => {
    const view = editorRef.current?.view
    if (!view) return
    const { from, to } = view.state.selection.main
    const hasRange = from !== to
    const start = hasRange ? from : 0
    const end = hasRange ? to : view.state.doc.length
    const original = view.state.sliceDoc(start, end)
    const shifted = shiftLyricsChords(original, semitones)
    if (shifted !== original) view.dispatch({ changes: { from: start, to: end, insert: shifted } })
  }, [])

  return (
    <div>
      {onChange && (
        <div className="flex items-center gap-1.5 px-3 py-2 border-b bg-muted/30 flex-wrap">
          <span className="text-xs text-muted-foreground shrink-0 mr-0.5">
            {t.songs.lyrics.shiftChords}
          </span>
          {[-1, 1].map((n) => (
            <button
              key={n}
              type="button"
              className="inline-flex items-center rounded-md border bg-background px-2 py-0.5 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleShift(n)}
              title={t.songs.lyrics.shiftChordsHint}
            >
              {n > 0 ? "+1" : "−1"} {t.songs.lyrics.semitone}
            </button>
          ))}
        </div>
      )}
      {onChange && <SectionWrapToolbar onWrap={handleWrap} />}
      <CodeMirror
        ref={editorRef}
        value={content}
        height="600px"
        theme={resolvedTheme === "dark" ? catppuccinMocha : catppuccinLatte}
        extensions={extensions}
        onChange={handleChange}
        basicSetup={basicSetup}
        data-cy="song-editor"
      />
    </div>
  )
}
