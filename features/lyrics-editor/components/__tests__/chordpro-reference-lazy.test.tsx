import { render, screen } from "@testing-library/react"
import { getTranslations } from "@/lib/i18n/translations"
import { LazyChordProReference } from "../chordpro-reference-lazy"

jest.mock("@/features/settings", () => ({
  useLocale: () => ({
    t: jest
      .requireActual<typeof import("@/lib/i18n/translations")>("@/lib/i18n/translations")
      .getTranslations("en")
  })
}))

// What the browser does when the file was replaced by a newer deployment
jest.mock("../chordpro-reference", () => {
  throw new Error("Loading chunk 2552 failed.")
})

const reference = getTranslations("en").songs.lyrics.reference

describe("LazyChordProReference", () => {
  it("offers a reload instead of breaking the page when its code cannot be fetched", async () => {
    render(<LazyChordProReference open onOpenChange={() => {}} />)
    expect(await screen.findByText(reference.loadFailed)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: reference.reload })).toBeInTheDocument()
  })
})
