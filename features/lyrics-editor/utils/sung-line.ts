// What is sung on a line of lyrics: chords, tabs and cues for the band are not.

const NOTE = /^[A-G][#b]?/
const QUALITY = /^(maj|min|sus|dim|aug|add|m|M|°|º)/
const SYMBOL = /^[0-9+\-#b()]/
const TAB_LINE = /^\s*[eBGDAE]\|[-0-9hpx|/\\\s]*$/
const CUE = /\b(x\s*\d+|\d+\s*x|solo|piano|redoble|sube|baja)\b/i
const REPEAT_COUNT = /^(x\s*\d+|\d+\s*x)$/i

/** `C`, `F#m7`, `E11+`, `A7M(9)`, `Eb7(4/9)`, `D/F#`. */
function isChord(word: string): boolean {
  const root = NOTE.exec(word)
  if (!root) return false
  let rest = word.slice(root[0].length)
  while (rest) {
    if (rest.startsWith("/")) {
      const bass = rest.slice(1)
      const note = NOTE.exec(bass)
      // A bass note ends the chord; `4/9` inside parentheses goes on.
      if (note) return bass.length === note[0].length
      rest = bass
      continue
    }
    const part = QUALITY.exec(rest) ?? SYMBOL.exec(rest)
    if (!part) return false
    rest = rest.slice(part[0].length)
  }
  return true
}

/** At least one chord and nothing else but bar lines and dashes. */
function onlyChords(text: string): boolean {
  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/^[.,:|-]+|[.,:|-]+$/g, ""))
    .filter(Boolean)
  return words.length > 0 && words.every(isChord)
}

/** `null` when nothing is sung on the line; a blank line stays blank. */
export function sungLine(line: string): string | null {
  if (!line.trim()) return ""
  if (TAB_LINE.test(line)) return null

  const clean = line.replace(/\u200b/g, " ").replace(/\[[^\]]*\]/g, "")
  const words = clean
    .replace(/\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, (group, inner: string) =>
      onlyChords(inner) || CUE.test(inner) ? "" : group
    )
    .replace(/\/\//g, "")
    .replace(/\s+/g, " ")
    .trim()

  if (!/[\p{L}\p{N}]/u.test(words) || onlyChords(words) || REPEAT_COUNT.test(words)) return null
  return words
}
