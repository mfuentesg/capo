import type { StateCommand, Text } from "@codemirror/state"
import type { EditorView } from "@codemirror/view"

// Every section as [opening, closing], in long and short form
const SECTION_PAIRS = [
  ...["chorus", "verse", "bridge", "tab", "grid", "intro", "outro", "pre_chorus", "box"].map(
    (name) => [`start_of_${name}`, `end_of_${name}`]
  ),
  ...["volta", "extend"].map((name) => [`start_of_${name}`, `end_of_${name}`]),
  ["soc", "eoc"],
  ["sov", "eov"],
  ["sob", "eob"],
  ["sot", "eot"],
  ["sog", "eog"],
  ["soi", "eoi"],
  ["soo", "eoo"],
  ["sopc", "eopc"],
  ["sbox", "ebox"],
  ["sovt", "eovt"],
  ["soex", "eoex"]
]

const END_BY_START = new Map(SECTION_PAIRS.map(([start, end]) => [start, end]))

// Long and short spellings close each other: {soc} ... {end_of_chorus}
const KIND_ALIASES: Record<string, string> = {
  c: "chorus",
  v: "verse",
  b: "bridge",
  t: "tab",
  g: "grid",
  i: "intro",
  o: "outro",
  pc: "pre_chorus",
  box: "box",
  vt: "volta",
  ex: "extend"
}

function sectionKind(directive: string): string {
  const suffix = directive.replace(/^(start_of_|end_of_|so|eo|s(?=box)|e(?=box))/, "")
  return KIND_ALIASES[suffix] ?? suffix
}

/** True when the next opening or closing directive of this kind closes the section. */
function isClosed(doc: Text, lineNumber: number, kind: string): boolean {
  for (let n = lineNumber + 1; n <= doc.lines; n++) {
    const name = /^\s*\{(\w+)/.exec(doc.line(n).text)?.[1].toLowerCase()
    if (!name || sectionKind(name) !== kind) continue
    return !END_BY_START.has(name)
  }
  return false
}

// Sections that usually take no name, so the cursor goes straight inside the block
const UNNAMED = new Set(["tab", "grid"])

/** Enter after a hand-typed opening directive adds its closing one. */
export const closeSectionOnEnter: StateCommand = ({ state, dispatch }) => {
  const { from, empty } = state.selection.main
  if (!empty) return false

  const line = state.doc.lineAt(from)
  const match = /^\s*\{(\w+)(?::([^}]*))?\}\s*$/.exec(line.text)
  if (!match) return false

  const start = match[1].toLowerCase()
  const end = END_BY_START.get(start)
  const beforeBrace = from === line.from + line.text.lastIndexOf("}")
  const atEnd = from === line.to
  // A {sbox: X, label} chip has no body to close
  if (!end || !(beforeBrace || atEnd) || /,\s*label\b/.test(match[2] ?? "")) return false

  if (!isClosed(state.doc, line.number, sectionKind(start))) {
    dispatch(
      state.update({
        changes: { from: line.to, insert: `\n\n{${end}}` },
        selection: { anchor: line.to + 1 },
        scrollIntoView: true,
        userEvent: "input"
      })
    )
    return true
  }

  // Already closed: only step in, so Enter before the brace does not split the directive
  if (!beforeBrace) return false
  const next = state.doc.line(line.number + 1)
  dispatch(
    state.update({
      changes: next.length === 0 ? undefined : { from: line.to, insert: "\n" },
      selection: { anchor: line.to + 1 },
      scrollIntoView: true,
      userEvent: "input"
    })
  )
  return true
}

/** Completion for a directive that opens or closes a section. `from` is right after "{". */
export function applySectionDirective(name: string) {
  return (view: EditorView, _completion: unknown, from: number, to: number) => {
    const { doc } = view.state
    const line = doc.lineAt(from)
    const rest = doc.sliceString(to, line.to)
    const end = END_BY_START.get(name)

    // Renaming a directive that already has a value: only swap the name
    if (rest.startsWith(":")) {
      view.dispatch({
        changes: { from, to, insert: name },
        selection: { anchor: from + name.length },
        userEvent: "input.complete"
      })
      return
    }

    const replaceTo = rest.startsWith("}") ? to + 1 : to
    const named = end !== undefined && !UNNAMED.has(sectionKind(name))
    const opening = named ? `${name}: }` : `${name}}`
    const addEnd =
      end !== undefined &&
      doc.sliceString(replaceTo, line.to).trim() === "" &&
      !isClosed(doc, line.number, sectionKind(name))

    const insert = addEnd ? `${opening}\n\n{${end}}` : opening
    // On the name, inside the new block, or after the directive
    const offset = named ? opening.length - 1 : opening.length + (addEnd ? 1 : 0)

    view.dispatch({
      changes: { from, to: replaceTo, insert },
      selection: { anchor: from + offset },
      scrollIntoView: true,
      userEvent: "input.complete"
    })
  }
}
