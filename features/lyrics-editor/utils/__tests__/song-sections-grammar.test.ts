import { splitSections } from "../song-sections"

/** `Name=words` per part and the order, with `/` for a new line. */
const run = (src: string) => {
  const { sections, order } = splitSections(src.replaceAll("/", "\n"))
  return {
    parts: sections.map((s) => `${s.name}=${s.lyrics.replaceAll("\n", "/")}`),
    order: order.join(",")
  }
}

const cases: [finding: string, src: string, parts: string[], order: string][] = [
  [
    "C1 comment intro",
    "{c: Intro}/[C] [G]//uno/dos",
    ["Intro=", "Verso 1=uno/dos"],
    "Intro,Verso 1"
  ],
  ["C1 text intro", "Intro:/[C] [G]//uno", ["Intro=", "Verso 1=uno"], "Intro,Verso 1"],
  ["C1 chords after colon", "INTRO: [C] [G]//uno", ["Intro=", "Verso 1=uno"], "Intro,Verso 1"],
  [
    "C2 written numbers",
    "[Verso 1]/a//b//[Verso 2]/c//[Coro]/d//[Verso 2]",
    ["Verso 1=a", "Verso 3=b", "Verso 2=c", "Coro=d"],
    "Verso 1,Verso 3,Verso 2,Coro,Verso 2"
  ],
  [
    "C3 comment part spans blank lines",
    "{c: Coro}/uno//dos//{c: Verso}/tres//{repeat: Coro}",
    ["Coro=uno//dos", "Verso 1=tres"],
    "Coro,Verso 1,Coro"
  ],
  [
    "I1 instrumentals keep their names",
    "{soi: Intro}/{eoi}/{soi: Interludio}/{eoi}/{soi: Intro 2}/{eoi}",
    ["Intro=", "Interludio=", "Intro 2="],
    "Intro,Interludio,Intro 2"
  ],
  [
    "I2 chords only never show words",
    "{sov}/a/{eov}/{sov}/[C] [G]/{eov}",
    ["Verso 1=a", "Verso 2="],
    "Verso 1,Verso 2"
  ],
  ["I3 named tab", "{sot: Solo}/e|--0--|/{eot}/uno", ["Solo=", "Verso 1=uno"], "Solo,Verso 1"],
  [
    "I3 repeat of a grid",
    "{sog: Intro}/| C . |/{eog}/uno//{repeat: Intro}",
    ["Intro=", "Verso 1=uno"],
    "Intro,Verso 1,Intro"
  ],
  ["I3 loose chords", "[C] [G] [D]//uno", ["Intro=", "Verso 1=uno"], "Intro,Verso 1"],
  [
    "I4 worded endings",
    "{soc}/a/{sovt: Primera vez}/b/{eovt}/{sovt: Segunda vez}/c/{eovt}/{eoc}",
    ["Coro=a/b", "Coro 2=a/c"],
    "Coro,Coro 2"
  ],
  [
    "I4 pass lists",
    "{soc}/a/{sovt: 1, 2}/b/{eovt}/{sovt: 3}/c/{eovt}/{eoc}",
    ["Coro=a/b", "Coro 2=a/c"],
    "Coro,Coro,Coro 2"
  ],
  [
    "I4 volta outside a block",
    "{c: Coro}/a/{sovt: 1}/b/{eovt}/{sovt: 2}/c/{eovt}",
    ["Coro=a/b", "Coro 2=a/c"],
    "Coro,Coro 2"
  ],
  [
    "I4 count cycles the endings",
    "{soc: Coro, 4}/a/{sovt: 1}/b/{eovt}/{sovt: 2}/c/{eovt}/{eoc}",
    ["Coro=a/b", "Coro 2=a/c"],
    "Coro,Coro 2,Coro,Coro 2"
  ],
  [
    "I4 every reference plays the endings",
    "{soc}/{sovt: 1}/b/{eovt}/{sovt: 2}/c/{eovt}/{eoc}/{chorus}",
    ["Coro=b", "Coro 2=c"],
    "Coro,Coro 2,Coro,Coro 2"
  ],
  [
    "I5 any comment a repeat names",
    "{c: Parte A}/uno/dos//{c: Parte B}/tres//{repeat: Parte A}/{repeat: Parte B}",
    ["Parte A=uno/dos", "Parte B=tres"],
    "Parte A,Parte B,Parte A,Parte B"
  ],
  [
    "real: a reference counts its own times",
    "{sob: Puente, 4}/a/{eob}/{repeat: Puente, 2}",
    ["Puente=a"],
    "Puente,Puente,Puente,Puente,Puente,Puente"
  ],
  [
    "real: a reference takes the latest part before it",
    "{soc: Coro}/a/{eoc}/{repeat: Coro}/{soc: Coro}/b/{eoc}/{repeat: Coro}",
    ["Coro=a", "Coro 2=b"],
    "Coro,Coro,Coro 2,Coro 2"
  ],
  ["real: a note chip is not a part", "{c: Solo bajo ..., label}/uno", ["Verso 1=uno"], "Verso 1"],
  [
    "real: lines right under a recall are a new part",
    "{soc}/a/{eoc}//Coro(x2): Oh.../b",
    ["Coro=a", "Coro 2=b"],
    "Coro,Coro 2,Coro 2"
  ],
  [
    "real: a paste with invisible spaces and bracketed labels",
    "\u200b[Intro] Em  G/\u200b/\u200b[First Part]/\u200b/\u200b[Chorus]/\u200bEm  C/\u200buno",
    ["Intro=", "Coro=uno"],
    "Intro,Coro"
  ],
  [
    "real: words after a counted heading are a cue",
    "Estrofa 3(x2): suave luego fuerte/uno",
    ["Verso 3=uno"],
    "Verso 3,Verso 3"
  ],
  [
    "real: a box that a repeat names",
    "{sbox: Intro Piano}/[C] [G]/{ebox}/uno//{repeat: Intro Piano}",
    ["Intro Piano=", "Verso 1=uno"],
    "Intro Piano,Verso 1,Intro Piano"
  ],
  ["I6 comment count", "{c: Coro, 2}/a", ["Coro=a"], "Coro,Coro"],
  ["I6 quoted comment", '{c: "Coro"}/a', ["Coro=a"], "Coro"],
  ["I7 comment above a block", "{c: Coro, label}/{soc}/a/{eoc}", ["Coro=a"], "Coro"],
  ["I7 comment names the block", "{c: Coro}/{sov: V}/a/{eov}", ["V=a"], "V"],
  ["I8 named box", "{sbox: Coro}/a/{ebox}/{repeat: Coro}", ["Coro=a"], "Coro,Coro"],
  ["I8 hidden box", "{sbox: X, label}/secreto/{ebox}/uno", ["Verso 1=uno"], "Verso 1"],
  ["I8 note box", "{sbox: NOTE}/Key changes to E!/{ebox}/uno", ["Verso 1=uno"], "Verso 1"],
  [
    "I9 directives share a line",
    "{soc: Coro}a b{eoc}{sov: V}c{eov}",
    ["Coro=a b", "V=c"],
    "Coro,V"
  ],
  ["I9 inline note", "uno {note: suave} dos", ["Verso 1=uno dos"], "Verso 1"],
  ["I10 repeat before", "{repeat: Coro}/{soc: Coro}/a/{eoc}", ["Coro=a"], "Coro,Coro"],
  [
    "I10 extend before",
    "{soex: Coro}/b/{eoex}/{soc: Coro}/a/{eoc}",
    ["Coro=a", "Coro 2=a/b"],
    "Coro 2,Coro"
  ],
  ["I11 heading count", "Coro x3/a", ["Coro=a"], "Coro,Coro,Coro"],
  ["I11 count first", "{soc}/a/{eoc}//Coro 2x", ["Coro=a"], "Coro,Coro,Coro"],
  [
    "I12 words after the colon",
    "Verso 1: Sublime gracia/que a un infeliz",
    ["Verso 1=Sublime gracia/que a un infeliz"],
    "Verso 1"
  ],
  [
    "I13 band text",
    "{soi: Intro, inline}/Bass: [Gm][Bb][Dm] x2/Electric Guitar: [F] x2/Bajo x2/{eoi}",
    ["Intro="],
    "Intro"
  ],
  ["I13 counted chords", "C G x2/| C | G | x2/N.C./D.C./uno", ["Verso 1=uno"], "Verso 1"],
  ["I13 heading with chords", "Intro C G//uno", ["Intro=", "Verso 1=uno"], "Intro,Verso 1"],
  ["I14 name decides", "{soc: Tag, tag}/a/{eoc}", ["Tag=a"], "Tag"]
]

it.each(cases)("%s", (_, src, parts, order) => expect(run(src)).toEqual({ parts, order }))

it("I11 counts a recall written between slashes", () => {
  expect(splitSections("{soc}\na\n{eoc}\n\n//(CORO)// x2").order).toEqual(["Coro", "Coro", "Coro"])
})

it("I14 takes the kind from the name before the directive", () => {
  expect(splitSections("{sov: Bridge}\na\n{eov}\n{soi: Interludio}\n{eoi}").sections).toMatchObject(
    [{ kind: "bridge" }, { kind: "interlude" }]
  )
})

it("exports the flags a part is written with", () => {
  expect(splitSections("{sob: Puente, vamp, skip}\na\n{eob}").sections[0]).toMatchObject({
    flags: ["vamp", "skip"]
  })
})

it.each(["{constructor}", "{__proto__}", "{start_of_toString}\na"])("I15 survives %s", (src) =>
  expect(() => splitSections(src)).not.toThrow()
)

it("I16 reads a widely spaced chord line at once", () => {
  const started = Date.now()
  splitSections(`Am${" ".repeat(4000)}F#m zz\n`.repeat(20))
  expect(Date.now() - started).toBeLessThan(500)
})
