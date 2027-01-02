import { fold, indexSongText, matches, searchSongs, snippet } from "../utils/match"

describe("matches", () => {
  it("ignores accents, case and punctuation", () => {
    expect(matches(fold("¿Dónde está, Señor?"), "donde senor")).toBe(true)
  })

  it("needs every typed word to start a word", () => {
    const text = fold("Cuan grande es Dios")

    expect(matches(text, "gran dio")).toBe(true)
    expect(matches(text, "rande")).toBe(false)
    expect(matches(text, "grande rey")).toBe(false)
  })

  it("matches nothing with only punctuation", () => {
    expect(matches(fold("Song"), "?")).toBe(false)
  })
})

describe("indexSongText", () => {
  it("joins the words that chords split, and leaves chords and directives out", () => {
    const text = indexSongText("{comment: Intro}\n[Am] [G]\nMi cora[G]zón", "Capo on three")

    expect(text.lines).toEqual(["Mi corazón", "Capo on three"])
    expect(matches(text.folded, "corazon")).toBe(true)
    expect(matches(text.folded, "am")).toBe(false)
  })

  it("picks the line with most of the typed words", () => {
    const text = indexSongText("te alabo\nte rindo mi ser", "")

    expect(snippet(text, "te rindo")).toBe("te rindo mi ser")
  })
})

describe("searchSongs", () => {
  it("puts titles before artists and artists before lyrics", () => {
    const songs = [
      { id: "sung", title: "One", artist: "x" },
      { id: "artist", title: "Two", artist: "Rey Band" },
      { id: "title", title: "Rey de reyes", artist: "y" },
      { id: "none", title: "Three", artist: "z" }
    ]
    const texts = new Map([["sung", indexSongText("el rey viene", "")]])

    expect(searchSongs(songs, texts, "rey").map((found) => found.song.id)).toEqual([
      "title",
      "artist",
      "sung"
    ])
  })
})
