import type { ReactNode } from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SongLyricsPanel } from "@/features/songs/components/song-lyrics-panel/song-lyrics-panel"
import { getSongAction } from "@/features/songs/api/actions"
import type { Song } from "@/features/songs/types"

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock("@/features/teams/lite", () => ({ useCanEditTeamContent: () => true }))
jest.mock("@/features/songs/api/actions", () => ({
  getSongAction: jest.fn(),
  getSongsAction: jest.fn(),
  getSongsAllBucketsAction: jest.fn(),
  createSongAction: jest.fn(),
  updateSongAction: jest.fn(),
  deleteSongAction: jest.fn(),
  transferSongToTeamAction: jest.fn()
}))
jest.mock("@/features/songs/api", () => ({ api: {} }))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: null }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {}, locale: "en" }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({}),
  useViewFilter: () => ({ viewFilter: { type: "personal" } })
}))
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: {
      songs: { lyricsLoadError: "Couldn't load the lyrics." },
      common: { tryAgain: "Try again" }
    }
  })
}))

jest.mock("@/features/songs/hooks/use-user-song-settings", () => ({
  useUserSongSettings: jest.fn(),
  useEffectiveSongSettings: () => ({}),
  useUpsertUserSongSettings: () => ({ mutate: jest.fn() })
}))

jest.mock("@/features/lyrics-editor", () => ({
  LyricsView: ({ song }: { song: Song }) => (
    <div data-testid="lyrics-view">{song.lyrics || "EMPTY_LYRICS_VIEW"}</div>
  )
}))

jest.mock("@/features/songs/components/song-actions-menu", () => ({
  SongActionsMenu: () => <div data-testid="actions-menu" />
}))

const mockGetSong = getSongAction as jest.Mock

const listSong = { id: "s1", title: "Es Navidad", artist: "Someone" } as Song

function renderPanel(song: Song = listSong) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return render(
    <SongLyricsPanel
      song={song}
      onClose={jest.fn()}
      onDelete={jest.fn()}
      onTransferSuccess={jest.fn()}
    />,
    { wrapper }
  )
}

beforeEach(() => {
  mockGetSong.mockReset()
})

describe("SongLyricsPanel", () => {
  it("shows a skeleton and no lyrics view while the full song is loading", () => {
    mockGetSong.mockReturnValue(new Promise(() => {}))

    const { container } = renderPanel()

    expect(container.querySelector("[data-slot='skeleton'], .animate-pulse")).toBeInTheDocument()
    expect(screen.queryByTestId("lyrics-view")).not.toBeInTheDocument()
  })

  it("renders the lyrics view with fetched lyrics on success", async () => {
    mockGetSong.mockResolvedValue({ ...listSong, lyrics: "Es navidad lyrics" })

    renderPanel()

    expect(await screen.findByText("Es navidad lyrics")).toBeInTheDocument()
    expect(screen.queryByText("Couldn't load the lyrics.")).not.toBeInTheDocument()
  })

  it("skips the skeleton when the list item already carries lyrics", () => {
    mockGetSong.mockReturnValue(new Promise(() => {}))

    renderPanel({ ...listSong, lyrics: "already here" })

    expect(screen.getByText("already here")).toBeInTheDocument()
  })

  it("shows the error and a retry button when the fetch fails, then recovers on retry", async () => {
    mockGetSong.mockRejectedValueOnce(new Error("network"))
    mockGetSong.mockResolvedValueOnce({ ...listSong, lyrics: "recovered lyrics" })

    renderPanel()

    expect(await screen.findByText("Couldn't load the lyrics.")).toBeInTheDocument()
    expect(screen.queryByTestId("lyrics-view")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Try again" }))

    expect(await screen.findByText("recovered lyrics")).toBeInTheDocument()
    expect(mockGetSong).toHaveBeenCalledTimes(2)
    expect(screen.queryByText("Couldn't load the lyrics.")).not.toBeInTheDocument()
  })

  it("shows the error state, not the empty lyrics view, when the action returns null", async () => {
    mockGetSong.mockResolvedValue(null)

    renderPanel()

    expect(await screen.findByText("Couldn't load the lyrics.")).toBeInTheDocument()
    expect(screen.queryByTestId("lyrics-view")).not.toBeInTheDocument()
  })

  it("still reaches the normal empty lyrics view for a song that genuinely has no lyrics", async () => {
    mockGetSong.mockResolvedValue({ ...listSong, lyrics: "" })

    renderPanel()

    await waitFor(() => expect(screen.getByTestId("lyrics-view")).toBeInTheDocument())
    expect(screen.getByText("EMPTY_LYRICS_VIEW")).toBeInTheDocument()
    expect(screen.queryByText("Couldn't load the lyrics.")).not.toBeInTheDocument()
  })
})
