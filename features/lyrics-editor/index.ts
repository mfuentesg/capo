"use client"

// Heavy components stay out of this barrel's static graph: LyricsView, ChordDiagram and
// the editor are lazy. RenderedSong / ChordProReference had no consumers through the
// barrel and kept chordsheetjs + the chord database in every route.
export { LyricsView, preloadLyricsView } from "./components/lyrics-view-lazy"
export { ChordDiagram } from "./components/chord-diagram-lazy"
export { LazySongEditor } from "./components/song-editor"

export { useLyricsSettings } from "./hooks"
export { soundingKeyOf } from "./utils/chord-spelling"

export type { LyricsEditorState } from "./types"
export type { ChordProDirective } from "./data/chordpro-directives"
