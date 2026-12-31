import { fireEvent, render, screen } from "@testing-library/react"
import { RenderedSong } from "../rendered-song"

jest.mock("next/dynamic", () => () => () => null)

// jsdom does not implement ResizeObserver
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

jest.mock("@/features/settings", () => ({
  useLocale: () => ({
    t: jest
      .requireActual<typeof import("@/lib/i18n/translations")>("@/lib/i18n/translations")
      .getTranslations("en")
  })
}))

const LYRICS = `{soi: Intro}
[Em][G][C]
{eoi}

{soc: Coro}
[G]Ahora puedo [D]ver
[Em]Oh puedo ver
{eoc}`

function collapse(name: string, showLyrics = true) {
  render(
    <RenderedSong lyrics={LYRICS} transpose={0} capo={0} fontSize={1} showLyrics={showLyrics} />
  )
  const header = screen.getByRole("button", { name, expanded: true })
  fireEvent.click(header)
  return header
}

describe("a collapsed section", () => {
  it("shows its first line so it can be recognised", () => {
    const header = collapse("Coro")
    expect(header).toHaveAttribute("aria-expanded", "false")
    expect(header).toHaveTextContent("Ahora puedo ver")
    expect(header).not.toHaveTextContent("Oh puedo ver")
  })

  it("shows its chords when it has no words", () => {
    expect(collapse("Intro")).toHaveTextContent("Em G C")
  })

  it("shows chords when lyrics are hidden", () => {
    const header = collapse("Coro", false)
    expect(header).toHaveTextContent("G D")
    expect(header).not.toHaveTextContent("Ahora")
  })

  it("looks like a folded block", () => {
    expect(collapse("Coro")).toHaveClass("section-repeat-collapsed")
  })
})
