import type { ChordPosition } from "@/features/chords"

/** A chord shape as stored in a ChordPro {define} line. */
export interface ChordShape {
  baseFret: number
  /** Low E to high e: -1 muted, 0 open, 1..4 relative to baseFret */
  frets: number[]
}

// Standard tuning E2, A2, D3, G3, B3, E4
const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64]
const WINDOW = 4

const SHAPE_LINE =
  /^\s*\{\s*(?:define|chord)\s*:\s*(\S+)\s+(?:base-fret\s+(\d+)\s+)?frets((?:\s+[^\s}]+){6})(?:\s+fingers\s[^}]*)?\s*\}\s*$/i

function parseLine(line: string): { name: string; shape: ChordShape } | null {
  const match = SHAPE_LINE.exec(line)
  if (!match) return null

  const [, name, base, fretList] = match
  const frets = fretList
    .trim()
    .split(/\s+/)
    .map((token) => (/^(x|n|-1)$/i.test(token) ? -1 : /^[0-4]$/.test(token) ? Number(token) : NaN))
  const baseFret = base === undefined ? 1 : Number(base)
  if (baseFret < 1 || frets.some(Number.isNaN)) return null

  return { name, shape: { baseFret, frets } }
}

const splitLines = (lyrics: string) => lyrics.split(/\r?\n/)

/** Fits a shape into the diagram's 4-fret window, or null when it cannot be drawn. */
export function normalizeShape(frets: number[], baseFret: number): ChordShape | null {
  if (frets.every((f) => f < 0)) return null

  const absolute = frets.map((f) => (f > 0 ? baseFret + f - 1 : f))
  const pressed = absolute.filter((f) => f > 0)
  const nextBase = Math.max(0, ...pressed) <= WINDOW ? 1 : Math.min(...pressed)
  const relative = absolute.map((f) => (f > 0 ? f - nextBase + 1 : f))

  return relative.some((f) => f > WINDOW) ? null : { baseFret: nextBase, frets: relative }
}

export function findChordShape(lyrics: string, chordName: string): ChordShape | null {
  let shape: ChordShape | null = null
  for (const line of splitLines(lyrics)) {
    const parsed = parseLine(line)
    if (parsed?.name === chordName) shape = parsed.shape
  }
  return shape
}

export function setChordShape(lyrics: string, chordName: string, shape: ChordShape): string {
  const frets = shape.frets.map((f) => (f < 0 ? "x" : f)).join(" ")
  const definition = `{define: ${chordName} base-fret ${shape.baseFret} frets ${frets}}`
  if (!lyrics) return definition

  const lines = splitLines(lyrics)
  const first = lines.findIndex((line) => parseLine(line)?.name === chordName)
  if (first === -1) return [definition, ...lines].join("\n")

  return lines
    .flatMap((line, i) => {
      if (i === first) return [definition]
      return parseLine(line)?.name === chordName ? [] : [line]
    })
    .join("\n")
}

export function removeChordShape(lyrics: string, chordName: string): string {
  return splitLines(lyrics)
    .filter((line) => parseLine(line)?.name !== chordName)
    .join("\n")
}

/** Drops shape lines so they leave no blank gap in the rendered song. */
export function stripChordShapes(lyrics: string): string {
  return splitLines(lyrics)
    .filter((line) => !parseLine(line))
    .join("\n")
}

/** Converts a shape to what the diagram renders, with fingering, barre and audio notes. */
export function toChordPosition({ baseFret, frets }: ChordShape): ChordPosition {
  const pressed = frets
    .map((fret, string) => ({ fret, string }))
    .filter((p) => p.fret > 0)
    .sort((a, b) => a.fret - b.fret || a.string - b.string)

  const lowest = pressed[0]?.fret
  const onLowest = pressed.filter((p) => p.fret === lowest).map((p) => p.string)
  // A barre only when there are more notes than fingers: open D and Em need none
  const hasBarre =
    pressed.length > WINDOW &&
    onLowest.length > 1 &&
    !frets.slice(onLowest[0], onLowest[onLowest.length - 1] + 1).includes(0)

  // The renderer draws a bar wherever two strings share a finger and fret, so
  // fingers stay distinct outside the barre.
  const fingers = [0, 0, 0, 0, 0, 0]
  let finger = 1
  if (hasBarre) {
    for (const string of onLowest) fingers[string] = finger
    finger++
  }
  for (const { string } of pressed) {
    if (fingers[string] === 0 && finger <= WINDOW) fingers[string] = finger++
  }

  const midi = frets.flatMap((f, i) =>
    f < 0 ? [] : [OPEN_STRING_MIDI[i] + (f === 0 ? 0 : baseFret + f - 1)]
  )

  return { frets, fingers, baseFret, barres: hasBarre ? [lowest] : [], midi }
}
