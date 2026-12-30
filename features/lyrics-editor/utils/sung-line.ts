// What is sung on a line of lyrics: chords, tabs and cues for the band are not.

const NOTE = /^[A-G][#b]?/
const QUALITY = /^(maj|min|sus|dim|aug|add|m|M|°|º)/
const SYMBOL = /^[0-9+\-#b()]/
const TAB_LINE = /^\s*[eBGDAE]\|[-0-9hpx|/\\\s]*$/
const COUNT = /^\(?(x\d+|\d+x)\)?$/i
const NO_CHORD = /^n\.?c\.?$/i
const NAVIGATION = /^(d\.?c\.?|d\.?s\.?)(\s+al\s+(coda|fine))?\.?$/i
const INSTRUMENT =
  /^((other|electric|acoustic)\s+)?(bass|bajo|guitarra(\s+(el[eé]ctrica|ac[uú]stica))?|guitar|piano|keys|teclado|drums|bater[ií]a|sax|viol[ií]n)\s*:?/i

/** A whole line for the band: "Guitarra eléctrica", "Key: G", "-VERSES-". */
const CUE_LINE =
  /^(guitarra\s+(el[eé]ctrica|ac[uú]stica)|(electric|acoustic)\s+guitar|(key|tono|tonalidad)\s*:\s*[A-G][#b]?m?|-+\s*(verses?|versos?)\s*-+|parte\s+\d+\s+de\s+\d+)$/i
const CUT = /^corte\s*:(.*)$/i

const TARGET = "(a\\s+[A-G][#b]?(\\s.*)?|(un\\s+|medio\\s+)?tono(\\s.*)?)"
/** A parenthesis that is only an instruction for the band: the whole of it, never a part. */
const CUES = [
  /^(x\s*\d+|\d+\s*x)$/i,
  /^redoble(\s*x\s*\d+)?$/i,
  /^s[oó]lo\s+(de\s+)?(piano|guitarra|bater[ií]a|bajo|teclado|voces|voz)$/i,
  /^(piano|guitarra)\s+solo$/i,
  /^(guitarra|piano|bajo)\s*\d+$/i,
  new RegExp(`^(sube|baja)\\s+${TARGET}$`, "i")
]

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

/** Chords, bar lines, dashes and counts, with nothing to sing among them. */
export function onlyChords(text: string): boolean {
  const words = text
    .split(/\s+/)
    .filter((w) => !COUNT.test(w) && !NO_CHORD.test(w))
    .map((w) => w.replace(/^[.,:|-]+|[.,:|-]+$/g, ""))
    .filter(Boolean)
  return words.every(isChord)
}

function isCue(inner: string): boolean {
  const cut = CUT.exec(inner)
  return onlyChords(cut ? cut[1] : inner) || CUES.some((cue) => cue.test(inner))
}

/** `null` when nothing is sung on the line; a blank line stays blank. */
export function sungLine(line: string): string | null {
  if (!line.trim()) return ""
  if (TAB_LINE.test(line)) return null

  const hadChords = line.includes("[")
  const clean = line.replace(/\u200b/g, " ").replace(/\[[^\]]*\]/g, "")
  let words = clean
    .replace(/\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, (group, inner: string) =>
      isCue(inner.trim()) ? "" : group
    )
    .replace(/\/\//g, "")
    .replace(/\s+/g, " ")
    .trim()
  // "Santo x2": the count is for the band.
  words = words.replace(/\s+(x\s?\d+|\d+x)$/i, "").trim()

  // "Bass: [Gm] x2", "Bajo x2": an instrument and what it plays.
  const label = INSTRUMENT.exec(words)
  if (label) {
    const rest = words.slice(label[0].length).trim()
    const marked =
      label[0].endsWith(":") || hadChords || words !== clean.replace(/\s+/g, " ").trim()
    if (marked && onlyChords(rest)) return null
  }

  if (CUE_LINE.test(words)) return null
  if (!/[\p{L}\p{N}]/u.test(words) || NAVIGATION.test(words) || onlyChords(words)) return null
  return words
}
