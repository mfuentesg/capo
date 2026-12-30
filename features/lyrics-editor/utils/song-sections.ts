// Splits a song's ChordPro lyrics into named parts and the order they are sung in. Other apps
// follow a song by these names and this order and read no ChordPro of their own, so this is the
// only place that decides them.
//
// Three passes: read directives and lines; gather the parts and the references to them; then
// name the parts and lay the song out. References are resolved last, so they may point ahead.

import { stripChordShapes } from "./chord-definitions"
import { normalizeLyricsText } from "./lyrics-text"
import { sungLine } from "./sung-line"

export type SectionKind =
  "intro" | "verse" | "preChorus" | "chorus" | "bridge" | "interlude" | "tag" | "outro"

export interface SongSection {
  name: string
  kind: SectionKind
  /** Empty for a part with nothing to sing. */
  lyrics: string
  /** Performance marks written on the part, when there are any. */
  flags?: string[]
}

export interface SongSections {
  sections: SongSection[]
  order: string[]
}

const MAX_ORDER = 500
const MAX_REPEAT = 16
const MAX_HEADING = 60
const FLAGS = ["attention", "skip", "forte", "piano", "vamp", "tag", "break"]

const WORDS: Record<SectionKind, string[]> = {
  verse: ["verso", "estrofa", "verse", "strofa", "estancia"],
  chorus: ["coro", "estribillo", "chorus", "refrain", "refran", "refrao", "estribilho", "choro"],
  preChorus: [
    "precoro",
    "pre-coro",
    "pre coro",
    "prechorus",
    "pre-chorus",
    "pre chorus",
    "preestribillo",
    "pre-estribillo",
    "pre estribillo",
    "pre-refrao"
  ],
  bridge: ["puente", "bridge", "ponte"],
  intro: ["intro", "introduccion", "introduction", "entrada"],
  outro: ["final", "outro", "ending", "coda", "cierre", "fin"],
  tag: ["tag", "remate"],
  interlude: ["interludio", "interlude", "instrumental", "solo"]
}

const DISPLAY: Record<SectionKind, string> = {
  verse: "Verso",
  chorus: "Coro",
  preChorus: "Pre-coro",
  bridge: "Puente",
  intro: "Intro",
  interlude: "Interludio",
  tag: "Tag",
  outro: "Final"
}

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim()

const kindOf = (word: string): SectionKind | undefined =>
  (Object.keys(WORDS) as SectionKind[]).find((kind) => WORDS[kind].includes(word))

const clamp = (count: number) => Math.min(Math.max(count, 1), MAX_REPEAT)

// ---- headings and directive values ------------------------------------------------------------

interface Heading {
  kind: SectionKind
  number?: number
  count: number
  /** Written between `//`: it sends the singers back to a part. */
  again: boolean
  /** What followed the colon. */
  rest: string
}

const COUNT_SUFFIX = /\s*\(?\s*\b(?:x\s*(\d+)|(\d+)\s*x)\s*\)?$/

/** A line naming a part: `Coro`, `[Verso 2]`, `//(CORO)// x2`, `Intro: C G`. */
function parseHeading(line: string): Heading | null {
  const colon = line.indexOf(":")
  const rest = colon < 0 ? "" : line.slice(colon + 1).trim()
  let head = (colon < 0 ? line : line.slice(0, colon)).replace(/\s+/g, " ").trim()
  if (!head || head.length > MAX_HEADING) return null

  const again = head.startsWith("//")
  head = fold(head)
  let count = 1
  const trim = (text: string) => text.replace(/^[/\-–— ]+|[/\-–— ]+$/g, "")
  head = trim(head)
  const suffix = COUNT_SUFFIX.exec(head)
  if (suffix) {
    count = clamp(Number(suffix[1] ?? suffix[2]))
    head = trim(head.slice(0, suffix.index))
  }
  const wrapped = /^[[(]([^\])]*)[\])]\s*(.*)$/.exec(head)
  if (wrapped) head = `${wrapped[1]} ${wrapped[2]}`.trim()

  const match = /^([a-z][a-z -]*?) ?(\d+)?(?: ?\([^)]*\))?$/.exec(head)
  if (!match) return null
  const kind = kindOf(match[1].trim())
  if (!kind) return null
  return { kind, number: match[2] ? Number(match[2]) : undefined, count, again, rest }
}

/** `Intro C G`: a part word and then only chords. */
function headingWithChords(line: string): Heading | null {
  const match = /^\s*(\[[^\]]*\]|\p{L}[\p{L}-]*)\s+(.+)$/u.exec(line)
  if (!match || sungLine(match[2]) !== null) return null
  const heading = parseHeading(match[1])
  return heading && { ...heading, rest: match[2] }
}

interface Value {
  name: string
  count: number
  label?: string
  flags: string[]
}

/** `Name[, count][, flags][, label: X]`, read like the lyrics view reads it. */
function parseValue(raw: string): Value {
  const unquote = (s: string) => s.replace(/^["']|["']$/g, "").trim()
  const [first = "", ...parts] = raw.split(",").map((part) => part.trim())
  const value: Value = { name: unquote(first), count: 1, flags: [] }
  for (const part of parts) {
    const label = /^label:\s*(.+)/i.exec(part)
    if (label) value.label = unquote(label[1])
    else if (/^\d+$/.test(part)) value.count = clamp(Number(part))
    else if (FLAGS.includes(part) || part === "label") value.flags.push(part)
  }
  return value
}

const ORDINALS = [
  ["primera", "primero", "first", "primeira", "1st"],
  ["segunda", "segundo", "second", "2nd"],
  ["tercera", "tercero", "third", "terceira", "3rd"],
  ["cuarta", "cuarto", "fourth", "quarta", "4th"]
]

/** The passes an ending is sung on: `1`, `1, 2`, `1-3`, `Segunda vez`. */
function parsePasses(label: string): number[] {
  const passes = new Set<number>()
  for (const [, from, to] of label.matchAll(/(\d+)(?:\s*-\s*(\d+))?/g)) {
    for (let n = clamp(Number(from)); n <= clamp(Number(to ?? from)); n++) passes.add(n)
  }
  const words = fold(label).split(/[^a-z0-9]+/)
  ORDINALS.forEach((names, i) => {
    if (names.some((name) => words.includes(name))) passes.add(i + 1)
  })
  return [...passes]
}

/** Words for a part that are exported under our own name for it: "Estribillo" is "Coro". */
const RENAMED: SectionKind[] = ["verse", "chorus", "preChorus"]

/** A written name that only says which part this is, such as "Refrão 2" or "Segunda Parte". */
function plainPart(name: string): { kind: SectionKind; number?: number } | null {
  const text = fold(name)
  const part = /^(?:(\S+) parte|parte (\d+))$/.exec(text)
  if (part) {
    const ordinal = ORDINALS.findIndex((names) => names.includes(part[1]))
    const number =
      ordinal >= 0 ? ordinal + 1 : Number(/^(\d+)[ªºa]?$/.exec(part[1])?.[1] ?? part[2])
    return number ? { kind: "verse", number } : null
  }
  const match = /^([a-z][a-z -]*?) ?(\d+)?$/.exec(text)
  const kind = match && kindOf(match[1])
  if (!kind || !RENAMED.includes(kind)) return null
  return { kind, number: match[2] ? Number(match[2]) : undefined }
}

// ---- reading ----------------------------------------------------------------------------------

type Token =
  | { type: "directive"; name: string; value: string }
  | { type: "text"; line: string }
  | { type: "blank" }

/** Directives that sit among words and end nothing. */
const INLINE = /\{\s*(?:note|define|chord)\b[^{}]*\}/gi
const DIRECTIVE = /(\{[^{}]*\})/
/** The name ends at a space, a colon or the brace; a lazy value here would backtrack for ages. */
const NAMED = /^\{\s*([a-z_]+)(?![^\s:}])([^}]*)\}$/i

function tokens(source: string): Token[] {
  const out: Token[] = []
  // Pastes from chord sites carry zero-width spaces, even on their blank lines.
  for (const raw of source.replace(/\u200b/g, "").split(/\r\n|\r|\n/)) {
    if (!raw.trim()) {
      out.push({ type: "blank" })
      continue
    }
    if (raw.trim().startsWith("#")) continue
    for (const piece of raw.replace(INLINE, "").split(DIRECTIVE)) {
      const text = piece.trim()
      if (!text) continue
      const directive = NAMED.exec(text)
      if (directive) {
        const value = directive[2].trim().replace(/^:/, "").trim()
        out.push({ type: "directive", name: directive[1].toLowerCase(), value })
      } else out.push({ type: "text", line: text })
    }
  }
  return out
}

// ---- gathering --------------------------------------------------------------------------------

interface Line {
  /** The endings this line belongs to; every pass when absent. */
  passes?: number[]
  text: string
}

interface Part {
  type: "part"
  kind: SectionKind
  number?: number
  /** A name written by the author, kept as is. */
  name?: string
  /** What the author calls it, for `repeat` and `start_of_extend`. */
  keys: string[]
  flags: string[]
  /** Where it ends: `end_of_*`, a blank line, or the next part. */
  closes: "end" | "blank" | "boundary"
  count: number
  lines: Line[]
  /** It holds chords, tabs or band text, so it is played even without words. */
  played: boolean
  /** A blank line went by before anything was written under it. */
  apart?: boolean
  /** The part it extends. */
  base?: string
  /** "Coro: Aleluya...": sends back to that part unless lines follow right under it. */
  recall?: { target: string; words: string }
}

interface Ref {
  type: "ref"
  target: string
  count: number
}

type Item = Part | Ref

const ENVIRONMENTS = new Map<string, string>([
  ["soc", "chorus"],
  ["sov", "verse"],
  ["sob", "bridge"],
  ["soi", "intro"],
  ["soo", "outro"],
  ["sopc", "pre chorus"],
  ["sot", "tab"],
  ["sog", "grid"],
  ["sbox", "box"],
  ["sovt", "volta"],
  ["soex", "extend"]
])

const END = /^(end_of_[a-z_]+|eo(v|c|b|i|o|pc|ex|t|g)|ebox|eovt)$/
const COMMENT = /^(c|ci|cb|comment|comment_italic|comment_box)$/

class Reader {
  readonly items: Item[] = []
  private open: Part | null = null
  private passes: number[] | undefined
  private endings = 0
  /** Skipping a tab, a grid or a hidden box. */
  private skipping = false
  /** Names that `repeat` and `start_of_extend` ask for. */
  private wanted: Set<string>

  constructor(private source: Token[]) {
    this.wanted = new Set(
      source.flatMap((t) =>
        t.type === "directive" && /^(repeat|soex|start_of_extend)$/.test(t.name)
          ? [fold(parseValue(t.value).name)]
          : []
      )
    )
  }

  read(): Item[] {
    for (const token of this.source) {
      if (token.type === "blank") this.blank()
      else if (token.type === "text") this.text(token.line)
      else this.directive(token.name, token.value)
    }
    this.close()
    return this.items
  }

  private begin(kind: SectionKind, options: Partial<Part>) {
    this.close()
    this.open = {
      type: "part",
      kind,
      keys: [],
      flags: [],
      closes: "blank",
      count: 1,
      lines: [],
      played: false,
      ...options
    }
    this.endings = 0
    this.passes = undefined
  }

  private close() {
    const part = this.open
    this.open = null
    this.passes = undefined
    if (!part) return
    if (part.recall && !part.lines.length) {
      this.items.push({ type: "ref", target: part.recall.target, count: part.count })
      return
    }
    // A heading nobody sang under sends back to that part, if the song has it.
    const bare = part.closes !== "end" && !part.lines.length && !part.played
    // No heading at all, as with an ending marker over nothing: there is no part to send back to.
    if (bare && !part.keys.length) return
    if (bare && this.has(part.kind, part.number)) {
      this.items.push({ type: "ref", target: part.keys[0], count: part.count })
      return
    }
    this.items.push(part)
  }

  private has(kind: SectionKind, number?: number) {
    return this.items.some(
      (i) => i.type === "part" && i.kind === kind && (!number || i.number === number)
    )
  }

  private blank() {
    if (this.open?.recall && !this.open.lines.length) return this.close()
    const part = this.open
    if (!part) return
    const sung = part.lines.some((l) => l.text)
    if (!part.lines.length && !part.played && part.closes !== "end") part.apart = true
    if (this.passes || part.closes === "end") part.lines.push({ passes: this.passes, text: "" })
    // Chords and no words: it was an instrumental, and what follows is something else.
    else if (!sung && part.played) this.close()
    else if (sung && part.closes === "blank") this.close()
    else if (sung) part.lines.push({ text: "" })
  }

  private text(line: string) {
    if (this.skipping) return
    const inBlock = this.open?.closes === "end"
    const heading = inBlock ? null : (parseHeading(line) ?? headingWithChords(line))
    if (heading) return this.heading(heading, line)

    // "[First Part]": a label we do not know, neither words nor chords.
    const label = /^\[([^\]]*)\]$/.exec(line)?.[1]
    if (label && sungLine(label) !== null) return
    const sung = sungLine(line)
    const recall = this.open?.recall
    if (recall?.words && sung && !this.open!.lines.length) {
      this.open!.lines.push({ text: recall.words })
    }
    if (!this.open) {
      this.begin(this.items.length ? "verse" : "intro", { played: true })
      // Words with no heading are a verse; chords alone are an intro or an interlude.
      if (sung) Object.assign(this.open!, { kind: "verse", played: false })
      else if (this.items.length) this.open!.kind = "interlude"
    } else if (sung && this.open.closes === "blank" && !this.open.keys.length) {
      // The chords above these words were theirs.
      if (!this.open.lines.length) Object.assign(this.open, { kind: "verse", played: false })
    }
    if (sung) this.open!.lines.push({ passes: this.passes, text: sung })
    else this.open!.played = true
  }

  private heading(heading: Heading, line: string) {
    this.close()
    const key = fold(line.split(":")[0].replace(/\//g, ""))
    const known = this.has(heading.kind, heading.number)
    const words = heading.rest ? sungLine(heading.rest) : null
    // After a counted heading the colon introduces a cue: "Verso 3 (x2): suave".
    if (known && heading.again) {
      this.items.push({ type: "ref", target: key, count: heading.count })
      return
    }
    this.begin(heading.kind, { number: heading.number, keys: [key], count: heading.count })
    if (known && words) {
      this.open!.recall = { target: key, words: heading.count === 1 ? words : "" }
      return
    }
    if (words && heading.count === 1) this.open!.lines.push({ text: words })
    else if (heading.rest && !words) this.open!.played = true
  }

  private comment(raw: string) {
    if (this.open?.closes === "end") return
    const value = parseValue(raw)
    const heading = parseHeading(value.name)
    const named = this.wanted.has(fold(value.name))
    if (!heading && !named) return

    this.close()
    const count = Math.max(value.count, heading?.count ?? 1)
    const keys = [fold(value.name)]
    if (heading?.again && this.has(heading.kind, heading.number)) {
      this.items.push({ type: "ref", target: keys[0], count })
      return
    }
    this.begin(heading?.kind ?? "verse", {
      number: heading?.number,
      name: heading ? undefined : value.name,
      keys,
      flags: value.flags.filter((f) => f !== "label"),
      closes: "boundary",
      count
    })
  }

  private directive(name: string, raw: string) {
    const env = /^start_of_(.+)$/.exec(name)?.[1] ?? ENVIRONMENTS.get(name)
    if (END.test(name)) {
      if (name === "end_of_volta" || name === "eovt") this.passes = undefined
      else if (this.skipping) this.skipping = false
      else if (name === "end_of_box" || name === "ebox") {
        if (this.open?.closes === "end") this.close()
      } else this.close()
      return
    }
    // A directive inside a tab nobody closed means the tab is over.
    if (env) this.skipping = false
    if (env === "volta") return this.volta(raw)
    if (env === "extend") return this.extend(parseValue(raw))
    if (env === "box") return this.box(parseValue(raw))
    if (env) return this.environment(env.replace(/_/g, " "), parseValue(raw))
    if (this.skipping) return
    if (COMMENT.test(name)) return this.comment(raw)
    if (name === "chorus") {
      this.close()
      this.items.push({ type: "ref", target: "{chorus}", count: 1 })
    }
    if (name === "repeat") {
      this.close()
      const value = parseValue(raw)
      const count = Math.max(value.count, parseHeading(value.name)?.count ?? 1)
      if (value.name) this.items.push({ type: "ref", target: fold(value.name), count })
    }
  }

  private volta(label: string) {
    if (!this.open) this.begin("verse", {})
    const passes = parsePasses(label)
    this.endings += 1
    this.passes = passes.length ? passes : [this.endings]
  }

  /** A heading with nothing under it names the block it sits on, or one of its own kind. */
  private adopt(kind: SectionKind | undefined): Part | null {
    const above = this.open
    if (!above || above.closes === "end" || above.lines.length || above.played) return null
    if (above.apart && above.kind !== kind) return null
    this.open = null
    return above
  }

  private environment(env: string, value: Value) {
    const hidden = env === "tab" || env === "grid"
    const fromName = parseHeading(value.name)
    const above = this.adopt(fromName?.kind ?? kindOf(env))
    if (hidden && !value.name) {
      this.close()
      this.skipping = true
      return
    }
    const kind =
      fromName?.kind ??
      // "Intro Piano" on a box: the first word says what it is.
      (env === "box" ? kindOf(fold(value.name).split(" ")[0]) : undefined) ??
      (value.flags.includes("tag") ? "tag" : undefined) ??
      kindOf(env) ??
      above?.kind ??
      (hidden ? "interlude" : "verse")
    const own = value.label ?? (value.name || undefined)
    const plain = own ? plainPart(own) : null
    this.begin(plain?.kind ?? kind, {
      number: plain?.number ?? fromName?.number ?? above?.number,
      // A part word is named like any other; anything else is the author's own name.
      name: plain ? undefined : (own ?? above?.name),
      keys: [...(value.name ? [fold(value.name)] : []), ...(above?.keys ?? [])],
      flags: value.flags.filter((f) => f !== "label"),
      closes: "end",
      count: Math.max(value.count, above?.count ?? 1),
      played: hidden
    })
    if (hidden) {
      this.close()
      this.skipping = true
    }
  }

  private box(value: Value) {
    if (value.flags.includes("label") || /^(note|nota)s?\b/i.test(value.name)) {
      this.close()
      this.skipping = true
      return
    }
    if (parseHeading(value.name) || this.wanted.has(fold(value.name))) {
      this.environment("box", value)
    }
  }

  private extend(value: Value) {
    this.close()
    this.begin("verse", {
      name: value.label,
      base: fold(value.name),
      flags: value.flags.filter((f) => f !== "label"),
      closes: "end",
      count: value.count
    })
  }
}

// ---- laying out -------------------------------------------------------------------------------

class Song {
  private sections: SongSection[] = []
  private order: string[] = []
  private names = new Set<string>()
  /** The names each part was given, one per time it is played. */
  private played = new Map<Part, string[]>()
  /** Once through the part with each of its endings: what a reference sings. */
  private cycles = new Map<Part, string[]>()
  private parts: Part[]
  private reserved: Set<string>

  constructor(private items: Item[]) {
    this.parts = items.filter((i): i is Part => i.type === "part")
    this.reserved = new Set(
      this.parts.flatMap((p) => (p.number ? [fold(`${DISPLAY[p.kind]} ${p.number}`)] : []))
    )
  }

  lay(): SongSections {
    let chorus: Part | undefined
    const before: Part[] = []
    for (const item of this.items) {
      if (item.type === "part") {
        this.playAll(this.namesOf(item))
        before.push(item)
        if (item.kind === "chorus") chorus = item
      } else {
        const part =
          item.target === "{chorus}"
            ? (chorus ?? this.parts.find((p) => p.kind === "chorus"))
            : this.find(item.target, before)
        if (!part) continue
        this.namesOf(part)
        const names = this.cycles.get(part)!
        for (let i = 0; i < item.count; i++) this.playAll(names)
      }
    }
    return { sections: this.sections, order: this.order }
  }

  private playAll(names: string[]) {
    for (const name of names) if (this.order.length < MAX_ORDER) this.order.push(name)
  }

  /** The latest part before the reference that answers to `target`, else the first after it. */
  private find(target: string, before: Part[], not?: Part): Part | undefined {
    const others = [
      ...[...before].reverse(),
      ...this.parts.filter((p) => !before.includes(p))
    ].filter((p) => p !== not)
    const written = others.find((p) => p.keys.includes(target) || fold(p.name ?? "") === target)
    if (written) return written
    const given = others.find((p) => this.played.get(p)?.some((n) => fold(n) === target))
    if (given) return given
    const heading = parseHeading(target)
    if (!heading) return undefined
    return others.find(
      (p) => p.kind === heading.kind && (!heading.number || p.number === heading.number)
    )
  }

  /** Names the part's passes, once, and returns them in the order they are sung. */
  private namesOf(part: Part): string[] {
    const known = this.played.get(part)
    if (known) return known
    this.played.set(part, [])

    const endings = Math.max(1, ...part.lines.flatMap((l) => l.passes ?? []))
    const total = Math.max(part.count, endings)
    const words = (pass: number) =>
      part.lines
        .filter((l) => !l.passes || l.passes.includes(pass))
        .map((l) => l.text)
        .join("\n")
        .trim()

    const earlier = this.parts.slice(0, this.parts.indexOf(part))
    const base = part.base === undefined ? undefined : this.find(part.base, earlier, part)
    const before = base
      ? this.namesOf(base).map((n) => this.sections.find((s) => s.name === n)!)
      : []
    const shaped = base ? { ...part, kind: base.kind } : part

    const made = this.sections.length
    const names: string[] = []
    for (let i = 0; i < total; i++) {
      const own = words((i % endings) + 1)
      const prior = before.length ? before[i % before.length].lyrics : ""
      names.push(this.add(shaped, [prior, own].filter(Boolean).join("\n")))
    }
    // A block written with no content at all replays the part it names.
    if (!part.lines.length && !part.played && !base) {
      const same = this.parts.find(
        (p) =>
          p !== part &&
          // Another empty block has nothing to replay, and two would ask each other forever.
          (p.lines.length > 0 || p.played) &&
          p.kind === part.kind &&
          (!part.number || p.number === part.number) &&
          (!part.name || fold(p.name ?? "") === fold(part.name))
      )
      if (same) {
        this.dropFrom(made)
        const again = this.namesOf(same)
        names.splice(0, names.length, ...Array.from({ length: part.count }, () => again).flat())
        // Absent when `same` is still being named: it extends this very block.
        this.cycles.set(part, this.cycles.get(same) ?? [])
      }
    }
    if (!this.cycles.has(part)) this.cycles.set(part, names.slice(0, endings))
    this.played.set(part, names)
    return names
  }

  /** Takes back the sections just made for an empty block, never one that was already there. */
  private dropFrom(made: number) {
    for (const section of this.sections.splice(made)) this.names.delete(fold(section.name))
  }

  /** The name of the part with these words, new or already there. */
  private add(part: Part, lyrics: string): string {
    const wanted = part.name ?? DISPLAY[part.kind]
    const same = this.sections.find(
      (s) =>
        s.kind === part.kind &&
        s.lyrics === lyrics &&
        // Instrumentals have no words to tell them apart, so the name does.
        (lyrics !== "" || fold(s.name) === fold(part.number ? `${wanted} ${part.number}` : wanted))
    )
    if (same) return same.name

    const free = (from: number) => {
      let n = from
      while (this.names.has(fold(`${wanted} ${n}`)) || this.reserved.has(fold(`${wanted} ${n}`)))
        n++
      return `${wanted} ${n}`
    }
    let name: string
    if (part.name) name = this.names.has(fold(wanted)) ? free(2) : wanted
    else if (part.number) {
      name = `${wanted} ${part.number}`
      if (this.names.has(fold(name))) name = free(part.number + 1)
    } else if (part.kind === "verse") name = free(1)
    else name = this.names.has(fold(wanted)) ? free(2) : wanted

    this.names.add(fold(name))
    this.sections.push({
      name,
      kind: part.kind,
      lyrics,
      ...(part.flags.length ? { flags: part.flags } : {})
    })
    return name
  }
}

export function splitSections(lyrics: string | null | undefined): SongSections {
  if (!lyrics) return { sections: [], order: [] }
  const source = normalizeLyricsText(stripChordShapes(lyrics))
  return new Song(new Reader(tokens(source)).read()).lay()
}
