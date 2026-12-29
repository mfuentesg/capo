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
    expect(names("{sov: Primera Parte}\nuno\n{eov}")).toEqual(["Primera Parte"])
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
    expect(out.order).toEqual(["Coro", "Verso 1", "Coro", "Verso 2"])
  })

  it("drops tab blocks and parts with nothing sung", () => {
    expect(names("{sot}\ne|--0--|\n{eot}\n{soi}\n[C] [G]\n{eoi}\nuno")).toEqual(["Verso 1"])
  })

  it("does not lose the song after a tab block that was never closed", () => {
    expect(names("{sot}\ne|--0--|\n{soc}\nuno\n{eoc}")).toEqual(["Coro"])
  })
})
