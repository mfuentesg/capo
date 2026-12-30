import { splitSections } from "../song-sections"

const names = (src: string) => splitSections(src).sections.map((s) => s.name)

describe("splitSections", () => {
  it("names explicit blocks and blank-line verses", () => {
    expect(splitSections("[G]uno\n\n{soc}\ndos\n{eoc}\n\ntres").sections).toEqual([
      { name: "Verso 1", kind: "verse", lyrics: "uno" },
      { name: "Coro", kind: "chorus", lyrics: "dos" },
      { name: "Verso 2", kind: "verse", lyrics: "tres" }
    ])
  })

  it("keeps the name a directive gives", () => {
    expect(names("{sov: Vamp final}\nuno\n{eov}")).toEqual(["Vamp final"])
  })

  it.each([
    ["{sov: Primera Parte}", "Verso 1"],
    ["{sov: Segunda Parte}", "Verso 2"],
    ["{sov: 1ª Parte}", "Verso 1"],
    ["{sov: Verse 3}", "Verso 3"],
    ["{sov: Estrofa}", "Verso 1"],
    ["{soc: Estribillo}", "Coro"],
    ["{soc: Estribillo 2}", "Coro 2"],
    ["{soc: Refrão}", "Coro"],
    ["{sov: Pre-Estribillo}", "Pre-coro"],
    ["{soc: Coro 2 + corte}", "Coro 2 + corte"],
    ["{soc: Refrão (Tag)}", "Refrão (Tag)"]
  ])("names %s as %s", (open, name) => {
    const end = open.startsWith("{soc") ? "{eoc}" : "{eov}"
    expect(names(`${open}\nuno\n${end}`)).toEqual([name])
  })

  it("plays a renamed part again by the name it was written with", () => {
    const out = splitSections("{soc: Estribillo}\na\n{eoc}\n{repeat: Estribillo}")
    expect(out.order).toEqual(["Coro", "Coro"])
  })

  it.each([
    ["{c: Coro}\nx", "Coro", "chorus"],
    ["Pre Estribillo:\nx", "Pre-coro", "preChorus"],
    ["VERSO (SOLO PIANO):\nx", "Verso 1", "verse"],
    ["Puente\nx", "Puente", "bridge"],
    ["Introducción\nx".normalize("NFD"), "Intro", "intro"],
    ["[Final]\nx", "Final", "outro"]
  ])("reads the heading in %s", (src, name, kind) => {
    expect(splitSections(src).sections).toEqual([{ name, kind, lyrics: "x" }])
  })

  it("does not take a sung line for a heading", () => {
    expect(splitSections("Coro de ángeles cantan").sections).toEqual([
      { name: "Verso 1", kind: "verse", lyrics: "Coro de ángeles cantan" }
    ])
  })

  it("plays a referenced part again instead of projecting the reference", () => {
    const out = splitSections("{soc}\nAleluya\n{eoc}\n\nuno\n\n//(CORO)//\n\n{repeat: Coro, 2}")
    expect(out.sections.map((s) => s.name)).toEqual(["Coro", "Verso 1"])
    expect(out.order).toEqual(["Coro", "Verso 1", "Coro", "Coro", "Coro"])
  })

  it("numbers different parts of one kind and reuses identical ones", () => {
    const out = splitSections("{soc}\na\n{eoc}\n{soc}\nb\n{eoc}\n{soc}\na\n{eoc}")
    expect(out.sections.map((s) => s.name)).toEqual(["Coro", "Coro 2"])
    expect(out.order).toEqual(["Coro", "Coro 2", "Coro"])
  })

  it("makes one part per volta pass", () => {
    const out = splitSections("{soc}\na\n{sovt: 1}\nb\n{eovt}\n{sovt: 2}\nc\n{eovt}\n{eoc}")
    expect(out.sections.map((s) => s.lyrics)).toEqual(["a\nb", "a\nc"])
  })

  it("extends a part into a new one", () => {
    const out = splitSections("{soc}\na\n{eoc}\n{soex: Coro}\nb\n{eoex}")
    expect(out.sections.map((s) => [s.name, s.lyrics])).toEqual([
      ["Coro", "a"],
      ["Coro 2", "a\nb"]
    ])
  })

  it("takes a part word followed by nothing as that part again", () => {
    const out = splitSections("CORO:\nAleluya\n\nuno\n\nCoro(x2): Aleluya...\n\ndos")
    expect(out.sections.map((s) => s.name)).toEqual(["Coro", "Verso 1", "Verso 2"])
    expect(out.order).toEqual(["Coro", "Verso 1", "Coro", "Coro", "Verso 2"])
  })

  it("drops tab blocks, keeping the chord-only intro as a part", () => {
    expect(names("{sot}\ne|--0--|\n{eot}\n{soi}\n[C] [G]\n{eoi}\nuno")).toEqual([
      "Intro",
      "Verso 1"
    ])
  })

  it("does not lose the song after a tab block that was never closed", () => {
    expect(names("{sot}\ne|--0--|\n{soc}\nuno\n{eoc}")).toEqual(["Coro"])
  })

  it("keeps a part with nothing to sing, so the order has no holes", () => {
    const out = splitSections(
      "{soi: Intro, inline}\n[G] | [D]\n{eoi}\n{soc}\nla\n{eoc}\n{c: Interludio}\n\n{sov}\nuno\n{eov}\nFINAL:"
    )
    expect(out.sections.map((s) => [s.name, s.kind, s.lyrics])).toEqual([
      ["Intro", "intro", ""],
      ["Coro", "chorus", "la"],
      ["Interludio", "interlude", ""],
      ["Verso 1", "verse", "uno"],
      ["Final", "outro", ""]
    ])
    expect(out.order).toEqual(["Intro", "Coro", "Interludio", "Verso 1", "Final"])
  })

  it("plays an empty block again as the part it names, and reads dashed headings", () => {
    const out = splitSections("{soc}\nla\n{eoc}\n-INTRO-\n\n{soc}\n{eoc}")
    expect(out.sections.map((s) => s.name)).toEqual(["Coro", "Intro"])
    expect(out.order).toEqual(["Coro", "Intro", "Coro"])
  })
})

it("reads a directive full of spaces without stalling the song list", () => {
  const started = performance.now()
  splitSections(`{c:${" ".repeat(20000)}x\nla`)
  expect(performance.now() - started).toBeLessThan(1000)
})

describe("splitSections with empty blocks", () => {
  const sound = (src: string) => {
    const { sections, order } = splitSections(src)
    const known = sections.map((s) => s.name)
    expect(order.filter((n) => !known.includes(n))).toEqual([])
  }

  it("does not throw when empty blocks would replay each other", () => {
    sound("{soc}\n{eoc}\n{soc}\n{eoc}\n{chorus}")
    sound("{soex: Coro}\nla\n{eoex}\n{soc}\n{eoc}\n{chorus}")
  })

  it("ignores an ending marker over nothing", () => {
    expect(splitSections("hola\n\n{sovt: 1}").order).toEqual(["Verso 1"])
  })

  it("keeps the part it already named when an empty block replays it", () => {
    sound("{sog: Coro}\n{soc}")
  })
})
