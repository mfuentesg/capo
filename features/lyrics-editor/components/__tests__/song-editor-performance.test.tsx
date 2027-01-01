import { useState } from "react"
import { act, render, screen } from "@testing-library/react"
import { StateEffect } from "@codemirror/state"
import type { TransactionSpec } from "@codemirror/state"
import { EditorView } from "@codemirror/view"
import es from "@/lib/i18n/locales/es.json"
import SongEditorImpl from "../song-editor-impl"

jest.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light" }) }))
jest.mock("@/hooks/use-translation", () => ({ useTranslation: () => ({ t: es }) }))

beforeAll(() => {
  // jsdom lays nothing out, and CodeMirror measures the caret
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
})

// Driven like LyricsView does it: every change re-renders the parent with a new callback
function Host() {
  const [text, setText] = useState("")
  return (
    <>
      <output>{text}</output>
      <SongEditorImpl content="uno" onChange={(value) => setText(value)} />
    </>
  )
}

it("does not reconfigure the editor while typing", async () => {
  const { container } = render(<Host />)
  const view = EditorView.findFromDOM(container.querySelector(".cm-editor") as HTMLElement)!
  const dispatch = jest.spyOn(view, "dispatch")

  for (const letter of ["a", "b", "c"]) {
    await act(async () => view.dispatch({ changes: { from: 0, insert: letter } }))
  }

  const reconfigures = dispatch.mock.calls
    .flat()
    .flatMap((spec) => (spec as TransactionSpec).effects ?? [])
    .filter((effect) => (effect as StateEffect<unknown>).is(StateEffect.reconfigure))
  expect(reconfigures).toHaveLength(0)
  // The latest text still reaches the parent
  expect(screen.getByRole("status")).toHaveTextContent("cbauno")
})
