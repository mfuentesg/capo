import { CompletionContext, type Completion } from "@codemirror/autocomplete"
import { EditorState } from "@codemirror/state"
import { EditorView } from "@codemirror/view"
import { closeSectionOnEnter } from "../auto-close"
import { chordProCompletions } from "../chordpro-lang"

/** "|" marks the cursor. */
function parse(marked: string) {
  const anchor = marked.indexOf("|")
  return { doc: marked.replace("|", ""), selection: { anchor } }
}

function show(state: EditorState) {
  const { head } = state.selection.main
  return `${state.sliceDoc(0, head)}|${state.sliceDoc(head)}`
}

/** Returns the resulting document, or null when the default Enter should run. */
function pressEnter(marked: string) {
  let next: EditorState | null = null
  const handled = closeSectionOnEnter({
    state: EditorState.create(parse(marked)),
    dispatch: (tr) => {
      next = tr.state
    }
  })
  return handled && next ? show(next) : null
}

function complete(marked: string, label: string) {
  const view = new EditorView({ state: EditorState.create(parse(marked)) })
  const pos = view.state.selection.main.head
  const result = chordProCompletions(new CompletionContext(view.state, pos, true))
  const option: Completion | undefined = result?.options.find((o) => o.label === label)
  if (!result || !option) throw new Error(`no completion for ${label}`)
  if (typeof option.apply === "function") option.apply(view, option, result.from, pos)
  else view.dispatch({ changes: { from: result.from, to: pos, insert: option.apply ?? label } })
  const output = show(view.state)
  view.destroy()
  return output
}

describe("closeSectionOnEnter", () => {
  it("adds the closing directive and leaves the cursor inside", () => {
    expect(pressEnter("{start_of_chorus: Coro}|")).toBe(
      "{start_of_chorus: Coro}\n|\n{end_of_chorus}"
    )
  })

  it("keeps the short form for short directives", () => {
    expect(pressEnter("{sov}|")).toBe("{sov}\n|\n{eov}")
  })

  it("works with the cursor just before the closing brace", () => {
    expect(pressEnter("{soc: Coro|}")).toBe("{soc: Coro}\n|\n{eoc}")
  })

  it("does not add a second closing directive", () => {
    expect(pressEnter("{soc: Coro}|\n[G]la\n{eoc}")).toBeNull()
  })

  it("moves into the block when the cursor is before the brace of a closed section", () => {
    expect(pressEnter("{soc: Coro|}\n\n{eoc}")).toBe("{soc: Coro}\n|\n{eoc}")
  })

  it("closes a new section written above an already closed one", () => {
    expect(pressEnter("{soc: A}|\n{soc: B}\n{eoc}")).toBe("{soc: A}\n|\n{eoc}\n{soc: B}\n{eoc}")
  })

  it.each(["{soc: Coro}\n|", "{title: Song}|", "{eoc}|", "{sbox: NOTE, label}|", "{so|c}"])(
    "leaves Enter alone for %j",
    (marked) => {
      expect(pressEnter(marked)).toBeNull()
    }
  )
})

describe("section completions", () => {
  it("inserts the whole block with the cursor on the name", () => {
    expect(complete("{start_o|}", "start_of_chorus")).toBe(
      "{start_of_chorus: |}\n\n{end_of_chorus}"
    )
  })

  it("puts the cursor inside the block for sections without a name", () => {
    expect(complete("{sot|}", "sot")).toBe("{sot}\n|\n{eot}")
  })

  it("adds the brace when there is none", () => {
    expect(complete("{so|", "soc")).toBe("{soc: |}\n\n{eoc}")
  })

  it("only renames the directive when the section is already closed", () => {
    expect(complete("{so|}\n[G]la\n{eoc}", "soc")).toBe("{soc: |}\n[G]la\n{eoc}")
  })

  it("does not duplicate the brace on closing directives", () => {
    expect(complete("{eo|}", "eoc")).toBe("{eoc}|")
  })
})
