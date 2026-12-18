import { EditorState } from "@codemirror/state"
import { CompletionContext } from "@codemirror/autocomplete"
import { chordProCompletions } from "../chordpro-lang"

function labels(doc: string): string[] {
  const state = EditorState.create({ doc })
  const result = chordProCompletions(new CompletionContext(state, doc.length, true))
  return (result && "options" in result ? result.options : []).map((o) => o.label)
}

describe("transpose completion", () => {
  it.each(["{soc: A, ", "{repeat: A, ", "{start_of_extend: A, ", "{sov: A, "])(
    "is suggested for %s",
    (doc) => expect(labels(doc)).toContain("transpose")
  )

  it.each(["{comment: A, ", "{c: A, ", "{comment_italic: A, ", "{comment_box: A, ", "{sbox: A, "])(
    "is not suggested for %s",
    (doc) => {
      expect(labels(doc)).not.toContain("transpose")
      expect(labels(doc)).toContain("inline")
    }
  )
})
