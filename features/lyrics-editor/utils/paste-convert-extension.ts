import { EditorView } from "@codemirror/view"
import { convertToChordPro, type DetectedFormat } from "./chordpro-converter"

interface PasteConvertOptions {
  onConversion?: (format: DetectedFormat, undo: () => void) => void
}

export function pasteConvertExtension({ onConversion }: PasteConvertOptions = {}) {
  return EditorView.domEventHandlers({
    paste(event, view) {
      const text = event.clipboardData?.getData("text/plain")
      if (!text) return false

      const { format, output } = convertToChordPro(text)

      if (format !== "chord-above-lyrics") return false

      event.preventDefault()
      const { from, to } = view.state.selection.main
      view.dispatch({ changes: { from, to, insert: output } })
      // Puts back exactly what was pasted, unless the converted text was edited since
      onConversion?.(format, () => {
        const end = from + output.length
        if (view.state.sliceDoc(from, end) !== output) return
        view.dispatch({ changes: { from, to: end, insert: text } })
      })
      return true
    }
  })
}
