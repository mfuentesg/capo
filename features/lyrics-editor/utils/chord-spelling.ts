import { transposeKey } from "@/lib/music-theory"

// Transposing by semitones can spell a chord against its key (A# in a song that lands in F).
// These pick sharps or flats from the key being played.

const TO_FLAT: Record<string, string> = {
  "C#": "Db",
  "D#": "Eb",
  "F#": "Gb",
  "G#": "Ab",
  "A#": "Bb"
}
const TO_SHARP: Record<string, string> = Object.fromEntries(
  Object.entries(TO_FLAT).map(([sharp, flat]) => [flat, sharp])
)

const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb"])
const FLAT_MINOR_KEYS = new Set(["D", "G", "C", "F", "Bb", "Eb"])

/** Respells the root and bass of a chord (or key) to suit `key`. */
export function spellForKey(chord: string, key: string): string {
  const match = /^([A-G][#b]?)(m(?!aj))?/.exec(key)
  if (!match) return chord
  const [, root, minor] = match
  const flatRoot = TO_FLAT[root] ?? root
  const useFlats = (minor ? FLAT_MINOR_KEYS : FLAT_KEYS).has(flatRoot)
  const table = useFlats ? TO_FLAT : TO_SHARP
  return chord.replace(/(^|\/)([A-G][#b])/g, (_, lead: string, note: string) => {
    return lead + (table[note] ?? note)
  })
}

export function spellChordsInHtml(html: string, key: string): string {
  return html.replace(
    /(<span class="chord">)([^<]*)(<\/span>)/g,
    (_, open: string, chord: string, close: string) => open + spellForKey(chord, key) + close
  )
}

/** The key a song sounds in once transposed, spelled as its chords are. */
export function soundingKeyOf(key: string, transpose: number): string {
  const sounding = transposeKey(key, transpose)
  return spellForKey(sounding, sounding)
}
