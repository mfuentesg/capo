import { render, screen, act } from "@testing-library/react"
import { ChordGrid } from "../components/chord-grid"
import type { ChordEntry } from "../utils/chord-db-helpers"

jest.mock("@/features/settings", () => ({
  useLocale: () => ({
    t: { chords: { glossary: { noResults: "No results" } }, common: { tryDifferentSearch: "Try" } }
  })
}))
jest.mock("../components/chord-card", () => ({
  ChordCard: ({ chord }: { chord: ChordEntry }) => <div data-testid="card">{chord.name}</div>
}))
jest.mock("next/dynamic", () => () => () => null)

type Callback = (entries: { isIntersecting: boolean }[]) => void
let trigger: Callback | null = null
let observed = 0

beforeEach(() => {
  trigger = null
  observed = 0
  ;(global as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    constructor(cb: Callback) {
      trigger = cb
    }
    observe() {
      observed++
    }
    disconnect() {}
  }
})

const makeChords = (n: number): ChordEntry[] =>
  Array.from({ length: n }, (_, i) => ({
    key: "C",
    suffix: `s${i}`,
    name: `C${i}`,
    positions: []
  })) as ChordEntry[]

describe("ChordGrid", () => {
  it("renders one page first, not every chord", () => {
    render(<ChordGrid chords={makeChords(100)} />)
    expect(screen.getAllByTestId("card")).toHaveLength(24)
  })

  it("adds another page when the end of the list scrolls into view", () => {
    render(<ChordGrid chords={makeChords(100)} />)
    act(() => trigger?.([{ isIntersecting: true }]))
    expect(screen.getAllByTestId("card")).toHaveLength(48)
  })

  it("ignores intersection callbacks that are not intersecting", () => {
    render(<ChordGrid chords={makeChords(100)} />)
    act(() => trigger?.([{ isIntersecting: false }]))
    expect(screen.getAllByTestId("card")).toHaveLength(24)
  })

  it("stops observing once everything is shown", () => {
    const list = makeChords(30)
    const { rerender } = render(<ChordGrid chords={list} />)
    act(() => trigger?.([{ isIntersecting: true }]))
    expect(screen.getAllByTestId("card")).toHaveLength(30)
    const before = observed
    rerender(<ChordGrid chords={list} />)
    expect(observed).toBe(before) // no sentinel left, nothing new to observe
  })

  it("starts from one page again when the list changes", () => {
    const { rerender } = render(<ChordGrid chords={makeChords(100)} />)
    act(() => trigger?.([{ isIntersecting: true }]))
    expect(screen.getAllByTestId("card")).toHaveLength(48)
    rerender(<ChordGrid chords={makeChords(90)} />)
    expect(screen.getAllByTestId("card")).toHaveLength(24)
  })

  it("shows the empty state for no chords", () => {
    render(<ChordGrid chords={[]} />)
    expect(screen.getByText("No results")).toBeInTheDocument()
  })
})
