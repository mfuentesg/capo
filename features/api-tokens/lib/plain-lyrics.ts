// ChordPro lyrics without the music, for consumers that only show words. Section directives and
// comments stay, so verses and choruses can still be told apart.
const TAB_OR_GRID =
  /\{\s*(?:start_of_tab|sot|start_of_grid|sog)\b[^}]*\}[\s\S]*?\{\s*(?:end_of_tab|eot|end_of_grid|eog)\s*\}/gi
const CHORD_DEFINITION = /^\s*\{\s*(?:define|chord)\b[^}]*\}\s*$/i
const CHORD = /\[[^\]\n]*\]/g
const HAS_WORDS = /[\p{L}\p{N}]/u

function stripLine(line: string): string | null {
  if (CHORD_DEFINITION.test(line)) return null
  const words = line.replace(CHORD, "")
  if (words === line) return line
  // A line that held only chords and bar marks goes away entirely.
  return HAS_WORDS.test(words) ? words.replace(/ {2,}/g, " ").trim() : null
}

export function stripChords(lyrics: string): string {
  return lyrics
    .replace(/\r\n/g, "\n")
    .replace(TAB_OR_GRID, "\u0000")
    .split("\n")
    .filter((line) => line !== "\u0000")
    .map(stripLine)
    .filter((line) => line !== null)
    .join("\n")
}
