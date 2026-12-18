import { buildSectionMap, buildSegments, parseSectionValue } from "../song-pipeline"

function render(lyrics: string, transpose = 0, capo = 0) {
  return buildSegments(lyrics, buildSectionMap(lyrics), transpose, capo, {}, "Comment")
}

function chords(html: string): string[] {
  return [...html.matchAll(/class="chord">([^<]+)</g)].map((m) => m[1])
}

describe("parseSectionValue transpose token", () => {
  it("parses positive and negative offsets", () => {
    expect(parseSectionValue("Coro, transpose: 2")).toMatchObject({
      name: "Coro",
      transpose: 2,
      count: 1
    })
    expect(parseSectionValue("Coro, transpose: -2").transpose).toBe(-2)
  })

  it("combines with count and flags", () => {
    expect(parseSectionValue("Coro, 2, inline, transpose: 3")).toMatchObject({
      count: 2,
      flags: ["inline"],
      transpose: 3
    })
  })

  it("is case-insensitive and whitespace-tolerant", () => {
    expect(parseSectionValue("Coro, transpose:2").transpose).toBe(2)
    expect(parseSectionValue("Coro, Transpose: +2").transpose).toBe(2)
    expect(parseSectionValue("Coro, TRANSPOSE:  -2").transpose).toBe(-2)
  })

  it.each(["Coro, transpose: 1.5", "Coro, transpose: abc", "Coro, transpose: 0", "Coro"])(
    "ignores %s",
    (raw) => {
      const parsed = parseSectionValue(raw)
      expect(parsed.transpose).toBe(0)
      expect(parsed.count).toBe(1)
    }
  )
})

describe("section transpose in buildSegments", () => {
  it("shifts a section up and down", () => {
    expect(chords(render("{soc: Coro, transpose: 2}\n[C]x\n{eoc}")[0].html)).toEqual(["D"])
    expect(chords(render("{soc: Coro, transpose: -2}\n[C]x\n{eoc}")[0].html)).toEqual(["Bb"])
  })

  it("treats transpose: 0 like no token", () => {
    expect(render("{sov: V, transpose: 0}\n[C]x\n{eov}")[0].html).toBe(
      render("{sov: V}\n[C]x\n{eov}")[0].html
    )
  })

  it.each([
    ["sov", "eov"],
    ["sob", "eob"],
    ["soi", "eoi"],
    ["soo", "eoo"],
    ["sopc", "eopc"],
    ["sot", "eot"],
    ["sog", "eog"]
  ])("applies to {%s}", (start, end) => {
    const segs = render(`{${start}: S, transpose: 2}\n[C]x\n{${end}}`)
    expect(chords(segs[0].html)).toEqual(["D"])
  })

  it("adds to global transpose, with capo applied after", () => {
    const withToken = render("{soc: Coro, transpose: 2}\n[C]x\n{eoc}", 1, 2)
    const global = render("{soc: Coro}\n[C]x\n{eoc}", 3, 2)
    expect(chords(withToken[0].html)).toEqual(chords(global[0].html))
    expect(withToken[0].html).toBe(global[0].html)
  })

  it("does not leak into later text outside the section", () => {
    const segs = render("{soc: Coro, transpose: 2}\n[C]x\n{eoc}\n[C]plain")
    expect(chords(segs[0].html)).toEqual(["D"])
    expect(chords(segs[1].html)).toEqual(["C"])
  })

  it("does not shift {comment}", () => {
    const segs = render("{comment: Note, transpose: 2}\n[C]plain")
    expect(chords(segs[segs.length - 1].html)).toEqual(["C"])
  })
})

describe("repeat and extend transpose", () => {
  const base = "{soc: Coro, transpose: 2}\n[C]x\n{eoc}\n"

  it("repeat clones original content, not the section's offset", () => {
    const seg = render(`${base}{repeat: Coro}`)[1]
    expect(chords(seg.html)).toEqual(["C"])
  })

  it("repeat uses its own transpose", () => {
    const seg = render(`${base}{repeat: Coro, transpose: 2}`)[1]
    expect(chords(seg.html)).toEqual(["D"])
  })

  it("repeat combines count, inline and transpose", () => {
    const seg = render(`${base}{repeat: Coro, 2, inline, transpose: 2}`)[1]
    expect(seg).toMatchObject({ type: "repeat", count: 2, found: true, flags: ["inline"] })
    expect(chords(seg.html)).toEqual(["D"])
  })

  it("repeat of a missing section does not throw", () => {
    const seg = render("{repeat: Missing, transpose: 2}")[0]
    expect(seg).toMatchObject({ type: "repeat", found: false })
  })

  it("extend shifts both the source and appended content", () => {
    const segs = render(
      "{soc: Coro}\n[C]a\n{eoc}\n{start_of_extend: Coro, transpose: 2}\n[G]b\n{end_of_extend}"
    )
    const ext = segs.find((s) => s.type === "extend")!
    expect(chords(ext.html)).toEqual(["D", "A"])
  })
})
