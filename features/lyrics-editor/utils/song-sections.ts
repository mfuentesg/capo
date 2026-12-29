// Splits a song's ChordPro lyrics into named parts and the order they are sung in. Other apps
// follow a song by these names, so this is the only place that decides them.

import { stripChordShapes } from "./chord-definitions"
import { normalizeLyricsText } from "./lyrics-text"
import { sungLine } from "./sung-line"

export type SectionKind =
  "intro" | "verse" | "preChorus" | "chorus" | "bridge" | "interlude" | "tag" | "outro"

export interface SongSection {
  name: string
  kind: SectionKind
  lyrics: string
}

export interface SongSections {
  sections: SongSection[]
  order: string[]
}

const MAX_ORDER = 500
const MAX_REPEAT = 16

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

const HEADING = /^([a-z][a-z -]*?)\s*(\d+)?\s*(?:\([^)]*\))?\s*(?:x\s*\d+)?\s*(?::.*)?$/

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

const kindOf = (word: string): SectionKind | undefined =>
  (Object.keys(WORDS) as SectionKind[]).find((kind) => WORDS[kind].includes(word))

interface Heading {
  kind: SectionKind
  number?: number
  /** Written between `//`: it sends the singers back to a part. */
  again: boolean
}

/** A whole line naming a part: `Coro`, `[Verso 2]`, `//(CORO)//`, `Coro(x2): Oh...`. */
function parseHeading(line: string): Heading | null {
  let text = line.trim()
  const again = text.startsWith("//")
  text = text.replace(/^[\/\-–— ]+|[\/\-–— ]+$/g, "")
  const wrapped = /^[[(]([^\])]*)[\])]\s*(.*)$/.exec(text)
  if (wrapped) text = `${wrapped[1]} ${wrapped[2]}`.trim()
  const match = HEADING.exec(fold(text))
  if (!match) return null
  const kind = kindOf(match[1].trim())
  return kind ? { kind, number: match[2] ? Number(match[2]) : undefined, again } : null
}

interface Value {
  name: string
  count: number
  label?: string
}

/** `Name[, count][, flags][, label: X]`, read like the lyrics view reads it. */
function parseValue(raw: string): Value {
  const unquote = (s: string) => s.replace(/^["']|["']$/g, "").trim()
  const [first = "", ...rest] = raw.split(",").map((part) => part.trim())
  const value: Value = { name: unquote(first), count: 1 }
  for (const part of rest) {
    const label = /^label:\s*(.+)/i.exec(part)
    if (label) value.label = unquote(label[1])
    else if (/^\d+$/.test(part)) value.count = Math.min(Math.max(Number(part), 1), MAX_REPEAT)
  }
  return value
}

interface Line {
  pass?: number
  text: string
}

interface Open {
  kind: SectionKind
  number?: number
  /** A name written by the author, kept as is. */
  name?: string
  /** What `repeat` and `start_of_extend` call it. */
  key?: string
  /** Closed by `end_of_*`; otherwise by a blank line. */
  explicit: boolean
  count: number
  lines: Line[]
}

const ENVIRONMENTS: Record<string, string> = {
  soc: "chorus",
  sov: "verse",
  sob: "bridge",
  soi: "intro",
  soo: "outro",
  sopc: "pre chorus",
  sot: "tab",
  sog: "grid"
}

class Splitter {
  private sections: SongSection[] = []
  private order: string[] = []
  private names = new Map<string, string[]>()
  private open: Open | null = null
  private pending: Heading | null = null
  private pass: number | undefined
  private skipping = false

  run(source: string): SongSections {
    const lines = source.split(/\r\n|\r|\n/)
    lines.forEach((line, i) => this.line(line.trim(), lines[i + 1]?.trim() ?? ""))
    this.flush()
    return { sections: this.sections, order: this.order }
  }

  private line(line: string, next: string) {
    const directive = /^\{\s*([a-z_]+)\s*(?:[:\s]\s*(.*?))?\s*\}$/i.exec(line)
    if (directive) return this.directive(directive[1].toLowerCase(), directive[2] ?? "")
    if (this.skipping || line.startsWith("#")) return
    if (!line) {
      if (this.open && !this.open.explicit) this.close()
      else this.open?.lines.push({ pass: this.pass, text: "" })
      return
    }
    const heading = this.open?.explicit ? null : parseHeading(line)
    if (heading) return this.heading(heading, !next)

    const sung = sungLine(line.replace(/\{[^}]*\}/g, ""))
    if (!sung) return
    if (!this.open) {
      const pending = this.pending
      this.pending = null
      this.begin(pending?.kind ?? "verse", { number: pending?.number })
    }
    this.open!.lines.push({ pass: this.open!.explicit ? this.pass : undefined, text: sung })
  }

  private heading(heading: Heading, alone: boolean) {
    this.flush()
    if ((heading.again || alone) && this.replay(heading)) return
    this.pending = heading
  }

  private directive(name: string, raw: string) {
    const env = /^start_of_(.+)$/.exec(name)?.[1] ?? ENVIRONMENTS[name]
    if (name === "start_of_extend" || name === "soex") return this.extend(parseValue(raw))
    if (env === "tab" || env === "grid") {
      this.flush()
      this.skipping = true
      return
    }
    // Any other block means a tab nobody closed is over.
    if (env && env !== "volta") this.skipping = false
    if (env === "box") return
    if (env === "volta" || name === "sovt") {
      const pass = /^(\d+)/.exec(raw)?.[1]
      this.pass = pass ? Math.min(Number(pass), MAX_REPEAT) : undefined
      return
    }
    if (name === "end_of_volta" || name === "eovt") {
      this.pass = undefined
      return
    }
    if (name === "end_of_box" || name === "ebox") return
    if (env) return this.startEnvironment(env.replace(/_/g, " "), parseValue(raw))
    if (name.startsWith("end_of_") || /^eo(v|c|b|i|o|pc|ex|t|g)$/.test(name)) {
      this.skipping = false
      this.close()
      return
    }
    if (/^(c|ci|cb|comment|comment_italic|comment_box)$/.test(name)) {
      const heading = this.open?.explicit ? null : parseHeading(raw.replace(/,\s*label$/, ""))
      if (heading) this.heading(heading, false)
      return
    }
    if (name === "chorus") {
      this.flush()
      this.replay({ kind: "chorus", again: true })
      return
    }
    if (name === "repeat") {
      this.flush()
      const value = parseValue(raw)
      const parts = this.names.get(fold(value.name))
      const heading = parseHeading(value.name)
      for (let i = 0; i < value.count; i++) {
        if (parts) parts.forEach((part) => this.play(part))
        else if (heading) this.replay(heading)
      }
    }
  }

  private startEnvironment(env: string, value: Value) {
    this.flush()
    const fromEnv = kindOf(env)
    const fromName = parseHeading(value.name)
    const kind = fromEnv ?? fromName?.kind ?? "verse"
    this.begin(kind, {
      number: fromName?.number,
      name: value.label ?? (value.name || undefined),
      key: value.name ? fold(value.name) : undefined,
      explicit: true,
      count: value.count
    })
  }

  private extend(value: Value) {
    this.flush()
    const base = this.find(value.name)
    this.begin(base?.kind ?? "verse", {
      name: value.label,
      explicit: true,
      count: value.count
    })
    if (base) this.open!.lines.push(...base.lyrics.split("\n").map((text) => ({ text })))
  }

  private begin(kind: SectionKind, options: Partial<Open> = {}) {
    this.close()
    this.open = { kind, explicit: false, count: 1, lines: [], ...options }
  }

  /** Closes the open part; a heading that got no words sends back to a part. */
  private flush() {
    this.close()
    const pending = this.pending
    this.pending = null
    if (!pending || this.replay(pending)) return
    this.play(this.add({ kind: pending.kind, number: pending.number }, ""))
  }

  private close() {
    const open = this.open
    this.open = null
    this.pass = undefined
    if (!open) return
    if (!open.lines.some((l) => l.text)) return this.silent(open)
    const passes = Math.max(open.count, ...open.lines.map((l) => l.pass ?? 1))
    const made: string[] = []
    for (let pass = 1; pass <= passes; pass++) {
      const lyrics = open.lines
        .filter((l) => l.pass === undefined || l.pass === pass)
        .map((l) => l.text)
        .join("\n")
        .trim()
      if (!lyrics) continue
      const name = this.add(open, lyrics)
      this.play(name)
      if (!made.includes(name)) made.push(name)
    }
    if (open.key && made.length) this.names.set(open.key, made)
  }

  /** A block with nothing to sing: the part it names again, else an instrumental one. */
  private silent(open: Open) {
    const known = open.name ? this.find(open.name) : this.sections.find((s) => s.kind === open.kind)
    const name = known?.name ?? this.add(open, "")
    for (let i = 0; i < open.count; i++) this.play(name)
    if (open.key) this.names.set(open.key, [name])
  }

  /** The name of the part with these words, new or already there. */
  private add(open: Pick<Open, "kind" | "number" | "name">, lyrics: string): string {
    const same = this.sections.find((s) => s.kind === open.kind && s.lyrics === lyrics)
    if (same) return same.name
    const taken = new Set(this.sections.map((s) => fold(s.name)))
    const free = (base: string, from: number) => {
      let n = from
      while (taken.has(fold(`${base} ${n}`))) n++
      return `${base} ${n}`
    }
    const base = open.name ?? DISPLAY[open.kind]
    let name: string
    if (open.name) name = taken.has(fold(base)) ? free(base, 2) : base
    else if (open.number) {
      name = `${base} ${open.number}`
      if (taken.has(fold(name))) name = free(base, open.number + 1)
    } else if (open.kind === "verse") name = free(base, 1)
    else name = taken.has(fold(base)) ? free(base, 2) : base
    this.sections.push({ name, kind: open.kind, lyrics })
    return name
  }

  private find(name: string): SongSection | undefined {
    const named = this.names.get(fold(name))?.[0]
    const wanted = fold(named ?? name)
    const exact = this.sections.find((s) => fold(s.name) === wanted)
    if (exact) return exact
    const heading = parseHeading(name)
    return heading && !heading.number
      ? this.sections.find((s) => s.kind === heading.kind)
      : undefined
  }

  private replay(heading: Heading): boolean {
    const ofKind = this.sections.filter((s) => s.kind === heading.kind)
    const part = heading.number
      ? ofKind.find((s) => s.name.endsWith(` ${heading.number}`))
      : ofKind[0]
    if (part) this.play(part.name)
    return !!part
  }

  private play(name: string) {
    if (this.order.length < MAX_ORDER) this.order.push(name)
  }
}

export function splitSections(lyrics: string | null | undefined): SongSections {
  if (!lyrics) return { sections: [], order: [] }
  return new Splitter().run(normalizeLyricsText(stripChordShapes(lyrics)))
}
