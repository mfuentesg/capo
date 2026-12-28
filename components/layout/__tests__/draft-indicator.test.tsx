import { render } from "@testing-library/react"
import { DraftIndicator } from "../draft-indicator"

const usePlaylists = jest.fn<{ data: never[] }, unknown[]>(() => ({ data: [] }))
const draft = { playlistDraft: [] as { id: string }[], isDraftOpen: false }

jest.mock("@/features/playlists/lite", () => ({
  usePlaylists: (...args: unknown[]) => usePlaylists(...args),
  useCreatePlaylist: () => ({ isPending: false }),
  useAddSongsToPlaylist: () => ({ isPending: false })
}))
jest.mock("@/features/playlist-draft", () => ({
  PlaylistDraft: () => null,
  usePlaylistDraft: () => draft
}))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: null }) }))
jest.mock("@/hooks/use-translation", () => ({ useTranslation: () => ({ t: {} }) }))

describe("DraftIndicator", () => {
  beforeEach(() => {
    usePlaylists.mockClear()
    draft.playlistDraft = []
    draft.isDraftOpen = false
  })

  it("does not load playlists while the draft is empty and closed", () => {
    render(<DraftIndicator />)
    expect(usePlaylists).toHaveBeenLastCalledWith(undefined, { enabled: false })
  })

  it.each([
    ["has songs", [{ id: "song-1" }], false],
    ["is open", [], true]
  ])("loads playlists when the draft %s", (_case, songs, open) => {
    draft.playlistDraft = songs
    draft.isDraftOpen = open
    render(<DraftIndicator />)
    expect(usePlaylists).toHaveBeenLastCalledWith(undefined, { enabled: true })
  })
})
