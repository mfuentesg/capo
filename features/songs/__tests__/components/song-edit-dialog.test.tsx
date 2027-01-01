import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SongEditDialog } from "@/features/songs/components/song-edit-dialog/song-edit-dialog"
import type { Song } from "@/features/songs/types"

jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: {
      common: { save: "Save", cancel: "Cancel", close: "Close" },
      validation: {
        required: "{field} is required",
        songTitle: "Song title",
        key: "Key",
        minBpm: "{min}",
        maxBpm: "{max}",
        youtubeUrl: "Not a YouTube video"
      },
      songs: { editDetails: "Edit", youtubeUrl: "YouTube video", tags: { title: "Tags" } }
    }
  })
}))
jest.mock("@/features/songs/components/key-select", () => ({ KeySelect: () => null }))
jest.mock("@/features/songs/components/tag-selector", () => ({ TagSelector: () => null }))
jest.mock("@/features/songs/hooks/use-tags", () => ({
  useTags: () => ({ data: [] }),
  useCreateTag: () => ({ mutateAsync: jest.fn() }),
  useDeleteTag: () => ({ mutate: jest.fn() }),
  useSetSongTags: () => ({ mutate: jest.fn() })
}))

const url = "https://youtu.be/dQw4w9WgXcQ"
const base = { id: "s1", title: "Song", artist: "", key: "G", bpm: 100 } as Song

function renderDialog(song: Song) {
  const onUpdate = jest.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SongEditDialog song={song} open onOpenChange={jest.fn()} onUpdate={onUpdate} />
    </QueryClientProvider>
  )
  return onUpdate
}

const typeLink = (value: string) =>
  fireEvent.change(screen.getByLabelText("YouTube video"), { target: { value } })
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }))

describe("SongEditDialog YouTube link", () => {
  it.each([
    ["adds", base, "youtu.be/dQw4w9WgXcQ", url],
    ["removes", { ...base, youtubeUrl: url }, "", ""]
  ])("%s the link", async (_, song, typed, saved) => {
    const onUpdate = renderDialog(song)
    typeLink(typed)
    save()
    await waitFor(() =>
      expect(onUpdate).toHaveBeenCalledWith("s1", expect.objectContaining({ youtubeUrl: saved }))
    )
  })

  it("leaves the link out when it did not change", async () => {
    const onUpdate = renderDialog({ ...base, youtubeUrl: url })
    save()
    await waitFor(() => expect(onUpdate).toHaveBeenCalled())
    const [, updates] = onUpdate.mock.calls[0] as [string, Partial<Song>]
    expect(updates).not.toHaveProperty("youtubeUrl")
  })

  it("rejects a link that is not a YouTube video", async () => {
    const onUpdate = renderDialog(base)
    typeLink("https://vimeo.com/1")
    save()
    expect(await screen.findByText("Not a YouTube video")).toBeInTheDocument()
    expect(onUpdate).not.toHaveBeenCalled()
  })
})
