import { render, screen, fireEvent, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { FontProvider, LocaleProvider, PaletteProvider, PaletteSettings } from "@/features/settings"
import { setPaletteAction } from "@/lib/actions/palette"
import { setFontAction } from "@/lib/actions/font"

jest.mock("@/lib/actions/palette", () => ({
  setPaletteAction: jest.fn().mockResolvedValue(undefined)
}))
jest.mock("@/lib/actions/font", () => ({
  setFontAction: jest.fn().mockResolvedValue(undefined)
}))

function renderSettings() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <LocaleProvider>
        <PaletteProvider>
          <FontProvider>
            <PaletteSettings />
          </FontProvider>
        </PaletteProvider>
      </LocaleProvider>
    </QueryClientProvider>
  )
}

describe("PaletteSettings", () => {
  beforeEach(() => jest.clearAllMocks())

  it("offers every palette and every font without expanding anything", () => {
    renderSettings()
    const [palettes, fonts] = screen.getAllByRole("radiogroup")
    expect(within(palettes).getAllByRole("radio")).toHaveLength(12)
    expect(within(fonts).getAllByRole("radio")).toHaveLength(12)
  })

  it("saves the chosen palette and font and marks them as checked", async () => {
    renderSettings()
    fireEvent.click(screen.getByRole("radio", { name: /gruvbox/i }))
    fireEvent.click(screen.getByRole("radio", { name: /manrope/i }))

    expect(await screen.findByRole("radio", { name: /gruvbox/i })).toBeChecked()
    expect(screen.getByRole("radio", { name: /manrope/i })).toBeChecked()
    expect(setPaletteAction).toHaveBeenCalledWith("gruvbox")
    expect(setFontAction).toHaveBeenCalledWith("manrope")
  })
})
