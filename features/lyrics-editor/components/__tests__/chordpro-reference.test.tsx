import { fireEvent, render, screen, within } from "@testing-library/react"
import { getTranslations } from "@/lib/i18n/translations"
import { CHORDPRO_DIRECTIVES, SECTION_FLAG_DOCS } from "../../data/chordpro-directives"
import { ChordProReference } from "../chordpro-reference"

// The chord diagram pop-up is not what is under test
jest.mock("../chord-diagram", () => ({ ChordDiagram: () => null }))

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

const t = getTranslations("en")
const reference = t.songs.lyrics.reference

function open() {
  render(<ChordProReference open onOpenChange={() => {}} />)
  return screen.getByRole("dialog")
}

function search(value: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } })
}

const entry = (name: string) => screen.queryByText(name, { selector: "summary code" })

describe("ChordProReference", () => {
  it("lists the sections first", () => {
    const headings = within(open()).getAllByRole("heading", { level: 3 })
    expect(headings[0]).toHaveTextContent(reference.section)
  })

  it("colours a section like the rendered song does", () => {
    open()
    expect(entry("{soc}")?.closest("[data-section-type]")).toHaveAttribute(
      "data-section-type",
      "chorus"
    )
  })

  it("finds a directive by its short or long name, with or without braces", () => {
    open()
    for (const query of ["sob", "{start_of_bridge", "Bridge"]) {
      search(query)
      expect(entry("{sob}")).toBeInTheDocument()
      expect(entry("{title}")).not.toBeInTheDocument()
    }
  })

  it("finds performance flags", () => {
    open()
    search("vamp")
    expect(entry("vamp")).toBeInTheDocument()
  })

  it("says so when nothing matches", () => {
    open()
    search("zzzz")
    expect(screen.getByText(reference.noResults)).toBeInTheDocument()
  })

  it("copies the example as written", () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    open()
    const row = entry("{sov}")!.closest("details")!
    fireEvent.click(within(row).getByRole("button", { name: reference.copy, hidden: true }))
    expect(writeText).toHaveBeenCalledWith(
      CHORDPRO_DIRECTIVES.find((d) => d.shorthand === "sov")!.example
    )
  })

  it("shows how an example looks once its entry is opened", () => {
    open()
    const row = entry("{soc}")!.closest("details")!
    expect(row.querySelector(".section-repeat-content")).toBeNull()
    row.open = true
    fireEvent(row, new Event("toggle"))
    expect(row.querySelector(".section-repeat-content .chord")).toHaveTextContent("G")
  })

  it.each([
    ...CHORDPRO_DIRECTIVES.filter((d) => ["section", "formatting"].includes(d.category)),
    ...SECTION_FLAG_DOCS
  ])("has a clean example for %o", ({ example }) => {
    expect(example).not.toContain("←")
  })
})
