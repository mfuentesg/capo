import { stripChords } from "../lib/plain-lyrics"

describe("stripChords", () => {
  it("removes chords without splitting words or leaving double spaces", () => {
    expect(stripChords("[G]Ama[D/F#]zing [Em7]grace\nsola [C] mente")).toBe(
      "Amazing grace\nsola mente"
    )
  })

  it("drops lines that held only chords, keeping verse breaks", () => {
    expect(stripChords("[G] [D]  [Em]\n| [C] | [G] |\nholy\n\n[G]holy")).toBe("holy\n\nholy")
  })

  it("keeps section directives and comments", () => {
    const text = "{start_of_chorus: Chorus}\n[G]la\n{end_of_chorus}\n{comment: Verse 2}"
    expect(stripChords(text)).toBe(
      "{start_of_chorus: Chorus}\nla\n{end_of_chorus}\n{comment: Verse 2}"
    )
  })

  it("removes tabs, grids and chord definitions", () => {
    const text =
      "{define: G base-fret 1 frets 3 2 0 0 0 3}\n{start_of_tab}\ne|--3--|\n{end_of_tab}\n{sog}\n| G . . . |\n{eog}\nla"
    expect(stripChords(text)).toBe("la")
  })
})
