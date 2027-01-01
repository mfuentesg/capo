import { act, fireEvent, render, screen } from "@testing-library/react"
import { EditorView } from "@codemirror/view"
import es from "@/lib/i18n/locales/es.json"
import SongEditorImpl from "../song-editor-impl"

jest.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light" }) }))
jest.mock("@/hooks/use-translation", () => ({ useTranslation: () => ({ t: es }) }))

const CONTENT = "uno dos\ntres cuatro\n\ncinco"

function setup() {
  const { container } = render(<SongEditorImpl content={CONTENT} onChange={jest.fn()} />)
  const view = EditorView.findFromDOM(container.querySelector(".cm-editor") as HTMLElement)!
  const select = (anchor: number, head = anchor) =>
    act(() => view.dispatch({ selection: { anchor, head } }))
  const wrapAsChorus = () => fireEvent.click(screen.getByRole("button", { name: "Chorus" }))
  return { view, select, wrapAsChorus }
}

describe("section buttons in the editor", () => {
  it("are there without selecting anything, so the text never moves", () => {
    const { select } = setup()
    expect(screen.getByRole("button", { name: "Chorus" })).toBeInTheDocument()

    select(0, 7)
    select(0)

    expect(screen.getByRole("button", { name: "Chorus" })).toBeInTheDocument()
  })

  it("wrap the line the caret is on", () => {
    const { view, select, wrapAsChorus } = setup()

    select(10)
    wrapAsChorus()

    expect(view.state.doc.toString()).toBe("uno dos\n{soc: Chorus}\ntres cuatro\n{eoc}\n\ncinco")
  })

  it("wrap whole lines when the selection cuts through them", () => {
    const { view, select, wrapAsChorus } = setup()

    select(4, 12)
    wrapAsChorus()

    expect(view.state.doc.toString()).toBe("{soc: Chorus}\nuno dos\ntres cuatro\n{eoc}\n\ncinco")
  })

  it("leave out the line a selection only reaches the start of", () => {
    const { view, select, wrapAsChorus } = setup()

    select(0, 8)
    wrapAsChorus()

    expect(view.state.doc.toString()).toBe("{soc: Chorus}\nuno dos\n{eoc}\ntres cuatro\n\ncinco")
  })

  it("open an empty section on an empty line, with the caret inside it", () => {
    const { view, select, wrapAsChorus } = setup()

    select(20)
    wrapAsChorus()

    expect(view.state.doc.toString()).toBe("uno dos\ntres cuatro\n{soc: Chorus}\n\n{eoc}\ncinco")
    expect(view.state.selection.main.head).toBe("uno dos\ntres cuatro\n{soc: Chorus}\n".length)
  })
})
