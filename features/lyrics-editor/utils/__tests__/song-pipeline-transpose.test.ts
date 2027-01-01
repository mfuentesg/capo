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

describe("transpose clamping and inline", () => {
  it("reduces huge values to one octave instantly", () => {
    const start = Date.now()
    const big = parseSectionValue("Coro, transpose: 99999999999").transpose
    const huge = parseSectionValue(`Coro, transpose: ${"9".repeat(400)}`).transpose
    const hugeNeg = parseSectionValue(`Coro, transpose: -${"9".repeat(400)}`).transpose
    for (const v of [big, huge, hugeNeg]) expect(Math.abs(v)).toBeLessThanOrEqual(11)
    expect(Date.now() - start).toBeLessThan(500)
  })

  it("normalizes octave multiples to 0 (no -0)", () => {
    expect(Object.is(parseSectionValue("A, transpose: -12").transpose, 0)).toBe(true)
    expect(Object.is(parseSectionValue("A, transpose: 12").transpose, 0)).toBe(true)
  })

  it("transpose: 14 renders like 2, and +-12 render the original", () => {
    const at = (t: string) => render(`{soc: C, transpose: ${t}}\n[C]x\n{eoc}`)[0].html
    expect(at("14")).toBe(at("2"))
    expect(at("-12")).toBe(at("0"))
    expect(chords(at("12"))).toEqual(["C"])
  })

  it("renders a huge value without hanging", () => {
    const segs = render("{soc: C, transpose: 123456789}\n[C]x\n{eoc}")
    expect(chords(segs[0].html)).toHaveLength(1)
  }, 5000)

  it("shifts chords in the inline layout", () => {
    const segs = render("{soi: Intro, inline, transpose: 2}\n[C] [G]\n{eoi}")
    expect(chords(segs[0].html)[0]).toBe("D")
  })
})

describe("sections nested inside another section", () => {
  const nested = [
    "{soc: Estribillo}",
    "",
    "{start_of_bridge: Puente}",
    "[F]uno",
    "{end_of_bridge}",
    "",
    "{start_of_bridge: Puente 2}",
    "[G]dos",
    "{end_of_bridge}",
    "",
    "{repeat: Puente}",
    "{eoc}"
  ].join("\n")

  it("can repeat the first block inside an outer one", () => {
    const repeat = render(nested).find((s) => s.type === "repeat")
    expect(repeat).toMatchObject({ name: "Puente", found: true, sectionType: "bridge" })
    expect(repeat && "html" in repeat && chords(repeat.html)).toEqual(["F"])
  })
})

describe("spelling of shifted chords", () => {
  const shifted = (lyrics: string, transpose: number, capo: number) =>
    chords((render(lyrics, transpose, capo)[0] as { html: string }).html)

  it("writes C and F instead of B# and E# with a capo", () => {
    expect(shifted("[Cm]a [D#]b [A#]c [G#/D#]d", 0, 3)).toEqual(["Am", "C", "G", "F/C"])
  })

  it("writes B and E instead of Cb and Fb", () => {
    expect(shifted("[Bb]a [Eb]b", 1, 0)).toEqual(["B", "E"])
  })

  it("leaves the author's spelling alone when nothing is shifted", () => {
    expect(shifted("[B#]a [Fb]b", 0, 0)).toEqual(["B#", "Fb"])
  })
})
