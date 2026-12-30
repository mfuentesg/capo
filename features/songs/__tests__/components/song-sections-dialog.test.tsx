import { render, screen } from "@testing-library/react"
import { SongSectionsDialog } from "@/features/songs/components/song-actions-menu/song-sections-dialog"

jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({ t: jest.requireActual<object>("@/lib/i18n/locales/es.json") })
}))

const open = (lyrics: string) =>
  render(<SongSectionsDialog lyrics={lyrics} open onOpenChange={jest.fn()} />)

it("shows each detected part with what is sung in it", () => {
  open("{soc}\n[G]la\n{eoc}")
  expect(screen.getByRole("heading", { name: "Coro" })).toBeInTheDocument()
  expect(screen.getByText("la")).toBeInTheDocument()
  expect(screen.queryByText(/\[G\]/)).not.toBeInTheDocument()
})

it("says so when no part is found", () => {
  open("")
  expect(screen.getByText("No se detectaron partes. Revisa la letra.")).toBeInTheDocument()
})

it("says which parts have nothing to sing", () => {
  open("{soi}\n[C]\n{eoi}")
  expect(screen.getByText("Instrumental")).toBeInTheDocument()
})
