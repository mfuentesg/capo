import * as React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { ChordDiagram } from "../chord-diagram"
import { findChordShape } from "../../utils/chord-definitions"

jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div>{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}))
jest.mock("@/components/chord-position-diagram", () => ({
  ChordPositionDiagram: ({ position }: { position: { fingers: number[] } }) => (
    <div data-testid="chord-svg">{position.fingers.join("")}</div>
  )
}))
jest.mock("@/features/settings", () => ({
  useLocale: () => ({ t: jest.requireActual<object>("@/lib/i18n/locales/en.json") })
}))
jest.mock("@/hooks/use-chord-orientation", () => ({
  useChordOrientation: () => ({ mirror: false })
}))

const lyrics = "{define: Gm base-fret 3 frets 1 3 3 1 1 1}\n[Gm]hi"
const button = (name: string) => screen.queryByRole("button", { name })

describe("ChordDiagram song shapes", () => {
  const onLyricsChange = jest.fn<void, [string]>()
  const show = (chordName: string, source = "[Am]hi", editable = true) =>
    render(
      <ChordDiagram
        chordName={chordName}
        onClose={jest.fn()}
        lyrics={source}
        onLyricsChange={editable ? onLyricsChange : undefined}
      />
    )

  beforeEach(() => onLyricsChange.mockClear())

  it("shows the song's shape first", () => {
    show("Gm", lyrics)
    expect(screen.getByText("This song's shape")).toBeInTheDocument()
    expect(button("Use this shape")).not.toBeInTheDocument()
  })

  it("saves the shown variation", () => {
    show("Am")
    fireEvent.click(button("Use this shape")!)
    expect(findChordShape(onLyricsChange.mock.calls[0][0], "Am")).not.toBeNull()
  })

  it("keeps the built-in fingering once that shape is saved", () => {
    const { unmount } = show("D")
    const builtIn = screen.getByTestId("chord-svg").textContent
    fireEvent.click(button("Use this shape")!)
    const [saved] = onLyricsChange.mock.calls[0]
    unmount()
    show("D", saved)
    expect(screen.getByText("This song's shape")).toBeInTheDocument()
    expect(screen.getByTestId("chord-svg").textContent).toBe(builtIn)
  })

  it("goes back to default", () => {
    show("Gm", lyrics)
    fireEvent.click(button("Back to default")!)
    expect(onLyricsChange).toHaveBeenCalledWith("[Gm]hi")
  })

  it("saves a drawn shape", () => {
    show("Am")
    fireEvent.click(button("Draw my own")!)
    fireEvent.click(button("Save shape")!)
    expect(findChordShape(onLyricsChange.mock.calls[0][0], "Am")).toEqual({
      baseFret: 1,
      frets: [-1, 0, 2, 2, 1, 0]
    })
  })

  it("draws a chord with no built-in diagram", () => {
    show("Cinvalid")
    fireEvent.click(button("Draw my own")!)
    expect(button("Save shape")).toBeDisabled()
    expect(screen.getByText("Play at least one string, within 4 frets")).toBeInTheDocument()
  })

  it("is read-only without onLyricsChange", () => {
    show("Gm", lyrics, false)
    expect(screen.getByText("This song's shape")).toBeInTheDocument()
    for (const name of ["Use this shape", "Draw my own", "Back to default"]) {
      expect(button(name)).not.toBeInTheDocument()
    }
  })
})
