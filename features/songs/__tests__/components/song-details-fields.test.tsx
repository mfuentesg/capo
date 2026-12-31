import { fireEvent, render, screen } from "@testing-library/react"
import { SongDetailsFields } from "@/features/songs/components/song-details-fields/song-details-fields"

jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: { songs: { songTitle: "Title", artist: "Artist", key: "Key", bpm: "BPM" } }
  })
}))

jest.mock("@/features/songs/components/key-select", () => ({
  KeySelect: ({ value, onValueChange }: { value: string; onValueChange: (v: string) => void }) => (
    <select aria-label="Key" value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="G">G</option>
      <option value="A">A</option>
    </select>
  )
}))

const song = { title: "Vasijas rotas", artist: "Hillsong", key: "G", bpm: 120 }

function renderFields() {
  const onSave = jest.fn()
  render(<SongDetailsFields song={song} onSave={onSave} />)
  return onSave
}

function type(label: string, value: string) {
  const input = screen.getByLabelText(label)
  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
  return input
}

describe("SongDetailsFields", () => {
  it.each([
    ["Title", "Vasijas", { title: "Vasijas" }],
    ["Artist", "Capo", { artist: "Capo" }],
    ["BPM", "96", { bpm: 96 }]
  ])("saves the %s on leaving the field", (label, value, update) => {
    const onSave = renderFields()
    type(label, value)
    expect(onSave).toHaveBeenCalledWith(update)
  })

  it("saves the key as soon as it is picked", () => {
    const onSave = renderFields()
    fireEvent.change(screen.getByLabelText("Key"), { target: { value: "A" } })
    expect(onSave).toHaveBeenCalledWith({ key: "A" })
  })

  it("does not save a field that did not change", () => {
    const onSave = renderFields()
    type("Title", "Vasijas rotas")
    expect(onSave).not.toHaveBeenCalled()
  })

  it.each([
    ["Title", "  ", "Vasijas rotas"],
    ["BPM", "20", "120"],
    ["BPM", "", "120"]
  ])("puts the %s back when it is left as %j", (label, value, previous) => {
    const onSave = renderFields()
    expect(type(label, value)).toHaveValue(label === "BPM" ? Number(previous) : previous)
    expect(onSave).not.toHaveBeenCalled()
  })
})
