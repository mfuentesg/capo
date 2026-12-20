import { buildSectionMap, buildSegments } from "../song-pipeline"
import {
  findChordShape,
  normalizeShape,
  removeChordShape,
  setChordShape,
  toChordPosition
} from "../chord-definitions"

describe("chord definitions", () => {
  const gm = { baseFret: 3, frets: [1, 3, 3, 1, 1, 1] }
  const line = "{define: Gm base-fret 3 frets 1 3 3 1 1 1}"

  it("adds at the top and reads back", () => {
    const out = setChordShape("[Gm]hi", "Gm", gm)
    expect(out).toBe(`${line}\n[Gm]hi`)
    expect(findChordShape(out, "Gm")).toEqual(gm)
  })
  it("replaces in place and leaves one line per name", () => {
    const out = setChordShape(`a\n{chord: Gm base-fret 3 frets 1 3 3 2 1 1}\nb\n${line}`, "Gm", gm)
    expect(out).toBe(`a\n${line}\nb`)
  })
  it("removes only that chord", () => {
    expect(removeChordShape(`${line}\n[Gm]hi`, "Gm")).toBe("[Gm]hi")
  })
  it("writes muted strings as x", () => {
    expect(setChordShape("", "D", { baseFret: 1, frets: [-1, -1, 0, 2, 3, 2] })).toContain(
      "frets x x 0 2 3 2"
    )
  })
  it.each(["G", "Gm7", "gm"])("does not match %s against Gm", (name) => {
    expect(findChordShape(line, name)).toBeNull()
  })
  it.each(["F#m7/C#", "C+", "E7(#9)"])("round-trips the name %s", (name) => {
    expect(findChordShape(setChordShape("", name, gm), name)).toEqual(gm)
  })
  it.each(["1 3 3 1 1", "a b c d e f", "1 9 3 1 1 1"])("ignores and keeps frets %s", (frets) => {
    const bad = `{define: Gm frets ${frets}}`
    expect(findChordShape(bad, "Gm")).toBeNull()
    expect(removeChordShape(bad, "Gm")).toBe(bad)
  })
  it("handles CRLF and loose spacing", () => {
    const src = "{ define : Gm base-fret 3 frets 1 3 3 1 1 1 }\r\n[Gm]hi"
    expect(findChordShape(src, "Gm")).toEqual(gm)
    expect(removeChordShape(src, "Gm")).toBe("[Gm]hi")
  })
  it("normalizes drawn shapes to the 4-fret window", () => {
    expect(normalizeShape([1, 3, 3, 1, 1, 1], 3)).toEqual(gm)
    expect(normalizeShape([-1, -1, 0, 2, 3, 2], 1)).toEqual({ baseFret: 1, frets: [-1, -1, 0, 2, 3, 2] })
    expect(normalizeShape([1, -1, -1, -1, -1, 5], 3)).toBeNull()
    expect(normalizeShape([-1, -1, -1, -1, -1, -1], 1)).toBeNull()
  })
  it("builds a diagram position with a barre", () => {
    const p = toChordPosition(gm)
    expect(p.barres).toEqual([1])
    expect(p.fingers).toEqual([1, 2, 3, 1, 1, 1])
    expect(p.midi).toEqual([43, 50, 55, 58, 62, 67])
  })
  it("draws no barre across open strings", () => {
    const p = toChordPosition({ baseFret: 1, frets: [3, 2, 0, 0, 0, 3] })
    expect(p.barres).toEqual([])
    expect(new Set(p.fingers.filter(Boolean)).size).toBe(3)
  })
  it.each([
    ["D", [-1, -1, 0, 2, 3, 2]],
    ["Em", [0, 2, 2, 0, 0, 0]]
  ])("draws no barre on an open %s", (_, frets) => {
    const p = toChordPosition({ baseFret: 1, frets })
    expect(p.barres).toEqual([])
    const fingers = p.fingers.filter(Boolean)
    expect(new Set(fingers).size).toBe(fingers.length)
  })
  it("renders the song the same with a define line", () => {
    const labels = {} as Parameters<typeof buildSegments>[4]
    const render = (l: string) => buildSegments(l, buildSectionMap(l), 0, 0, labels, "Comment")
    expect(render(`${line}\n[Gm]hi`)).toEqual(render("[Gm]hi"))
  })
})
