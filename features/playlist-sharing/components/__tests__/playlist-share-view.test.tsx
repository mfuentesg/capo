import { act, fireEvent, render, screen } from "@testing-library/react"
import { useSyncExternalStore, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { PlaylistShareView } from "../playlist-share-view"
import { LocaleProvider } from "@/features/settings"
import { AppContextProvider } from "@/features/app-context"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { PlaylistWithSongs } from "@/features/playlists"
import type { Song } from "@/features/songs"

interface RealtimeCallbacks {
  onSongsChange: (songs: Song[]) => void
}
const mockRealtime: { current: RealtimeCallbacks | null } = { current: null }

// As Next does: follows the address through pushState, replaceState and Back
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useSearchParams: () => {
    const search = useSyncExternalStore(
      (notify) => {
        window.addEventListener("popstate", notify)
        window.addEventListener("test:navigated", notify)
        return () => {
          window.removeEventListener("popstate", notify)
          window.removeEventListener("test:navigated", notify)
        }
      },
      () => window.location.search,
      () => ""
    )
    return new URLSearchParams(search)
  }
}))

jest.mock("../../hooks", () => ({
  usePublicPlaylistRealtime: (_id: string, _code: string, callbacks: RealtimeCallbacks) => {
    mockRealtime.current = callbacks
  }
}))

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  )
}))

jest.mock("@/features/playlists", () => ({
  reorderPlaylistSongsAction: jest.fn().mockResolvedValue(undefined),
  updatePlaylistAction: jest.fn().mockResolvedValue(undefined),
  getPublicPlaylistByShareCode: jest.fn().mockResolvedValue(null)
}))

jest.mock("@/features/auth", () => ({
  useUser: () => ({ data: null })
}))

jest.mock("@/features/songs", () => ({
  useAllUserSongSettings: jest.fn().mockReturnValue({ data: [] }),
  useEffectiveSongSettings: jest.fn().mockReturnValue({ capo: 0, transpose: 0 }),
  useUpsertUserSongSettings: jest.fn().mockReturnValue({ mutate: jest.fn() }),
  useUpdateSong: jest.fn().mockReturnValue({ mutate: jest.fn(), isPending: false }),
  useUserPreferences: jest.fn().mockReturnValue({ data: null })
}))

jest.mock("@hello-pangea/dnd", () => ({
  DragDropContext: ({ children }: { children: ReactNode }) => <>{children}</>,
  Droppable: ({
    children
  }: {
    children: (provided: object, snapshot: object) => ReactNode
  }) => <>{children({ innerRef: jest.fn(), droppableProps: {}, placeholder: null }, {})}</>,
  Draggable: ({
    children
  }: {
    children: (provided: object, snapshot: object) => ReactNode
  }) =>
    <>{children({ innerRef: jest.fn(), draggableProps: {}, dragHandleProps: {} }, { isDragging: false })}</>
}))

jest.mock("@/lib/offline", () => ({
  saveForOffline: jest.fn().mockResolvedValue(true)
}))
jest.mock("@/features/lyrics-editor", () => ({
  ...jest.requireActual<object>("@/features/lyrics-editor/utils/chord-spelling"),
  LyricsView: ({
    song,
    nextSong,
    onNextSong,
    onClose
  }: {
    song: Song
    nextSong?: Song
    onNextSong: () => void
    onClose: () => void
  }) => (
    <div data-testid="lyrics">
      <p>Playing {song.title}</p>
      <button onClick={onNextSong}>Up next {nextSong?.title ?? "nothing"}</button>
      <button onClick={onClose}>Close song</button>
    </div>
  ),
  preloadLyricsView: jest.fn().mockResolvedValue(undefined)
}))

function renderWithProviders(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const mockRouter: AppRouterInstance = {
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    bfcacheId: "test-bfcache-id"
  }

  return render(
    <AppRouterContext.Provider value={mockRouter}>
      <QueryClientProvider client={queryClient}>
        <AppContextProvider>
          <LocaleProvider>{ui}</LocaleProvider>
        </AppContextProvider>
      </QueryClientProvider>
    </AppRouterContext.Provider>
  )
}

const viewOnlyPlaylist: PlaylistWithSongs = {
  id: "playlist-public-1",
  name: "Shared Set",
  description: "Server sorted playlist",
  songs: [
    { id: "song-2", title: "Second Song", artist: "Artist B", key: "G", bpm: 108 },
    { id: "song-1", title: "First Song", artist: "Artist A", key: "C", bpm: 96 }
  ],
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
  visibility: "public",
  allowGuestEditing: false,
  shareCode: "share-code-123"
}

const guestEditingPlaylist: PlaylistWithSongs = {
  ...viewOnlyPlaylist,
  allowGuestEditing: true
}

describe("PlaylistShareView", () => {
  const pushState = window.history.pushState
  const replaceState = window.history.replaceState
  beforeAll(() => {
    const notifying =
      (original: typeof pushState): typeof pushState =>
      (...args) => {
        original.apply(window.history, args)
        window.dispatchEvent(new Event("test:navigated"))
      }
    window.history.pushState = notifying(pushState)
    window.history.replaceState = notifying(replaceState)
  })
  afterAll(() => {
    window.history.pushState = pushState
    window.history.replaceState = replaceState
  })
  beforeEach(() => {
    window.scrollTo = jest.fn()
    window.history.replaceState(null, "", "/shared/share-code-123")
  })

  it("renders songs in server-provided order for view-only playlist", () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    const songButtons = screen.getAllByRole("button", { name: /Song/ })
    expect(songButtons.map((btn) => btn.textContent)).toEqual([
      expect.stringContaining("Second Song"),
      expect.stringContaining("First Song")
    ])
  })

  // A line of its own appeared late, pushed the actions down and became the largest paint
  it("says it works offline in a place that was already held for it", async () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    const mark = screen.getByRole("img", { name: "Available offline" })
    expect(mark).toHaveClass("invisible")
    expect(await screen.findByText(/Saved on this device/)).toBeInTheDocument()
    expect(mark).not.toHaveClass("invisible")
  })

  it("renders share button when shareCode is present", () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument()
  })

  it("shows tempo, capo and the key the song sounds in", () => {
    const songs = [{ ...viewOnlyPlaylist.songs[0], key: "A", transpose: 1, capo: 3 }]
    renderWithProviders(<PlaylistShareView playlist={{ ...viewOnlyPlaylist, songs }} />)

    const row = screen.getByRole("button", { name: /Second Song/ })
    expect(row).toHaveTextContent("108 BPM · Capo 3")
    expect(row).toHaveTextContent(/Bb$/)
  })

  it("tells guests who may reorder, and only them, how to", () => {
    const { unmount } = renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)
    expect(screen.queryByText(/Drag to change the order/)).not.toBeInTheDocument()
    unmount()

    renderWithProviders(<PlaylistShareView playlist={guestEditingPlaylist} />)
    expect(screen.getByText(/Drag to change the order/)).toBeInTheDocument()
  })

  it("keeps opening and moving a song apart when guest editing is enabled", async () => {
    renderWithProviders(<PlaylistShareView playlist={guestEditingPlaylist} />)

    expect(await screen.findByLabelText("Move Second Song")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^1 ?Second Song/ }))
    expect(screen.getByText("Playing Second Song")).toBeInTheDocument()
  })

  it("plays from the first song and moves on through the setlist", () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    fireEvent.click(screen.getByRole("button", { name: "Play" }))
    expect(screen.getByText("Playing Second Song")).toBeInTheDocument()

    fireEvent.click(screen.getByText("Up next First Song"))
    expect(screen.getByText("Playing First Song")).toBeInTheDocument()
    expect(screen.getByText("Up next nothing")).toBeInTheDocument()
  })

  it("returns to the setlist on Back, marking the song just played", async () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)
    fireEvent.click(screen.getByRole("button", { name: /First Song/ }))
    expect(window.location.search).toBe("?song=song-1")

    await act(async () => {
      window.history.back()
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
    })

    expect(screen.queryByTestId("lyrics")).not.toBeInTheDocument()
    expect(window.location.pathname).toBe("/shared/share-code-123")
    expect(screen.getByRole("button", { name: /First Song/ })).toHaveAttribute("data-last-opened")
  })

  it("opens the song a link points to", () => {
    window.history.replaceState(null, "", "/shared/share-code-123?song=song-1")
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    expect(screen.getByText("Playing First Song")).toBeInTheDocument()
  })

  // It followed the position, so a reorder by someone else swapped the song mid-performance
  it("stays on the song being played when someone reorders the setlist", () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)
    fireEvent.click(screen.getByRole("button", { name: /Second Song/ }))

    act(() => mockRealtime.current?.onSongsChange([...viewOnlyPlaylist.songs].reverse()))

    expect(screen.getByText("Playing Second Song")).toBeInTheDocument()
  })

  describe("sharing", () => {
    const setPointer = (isTouch: boolean) => {
      window.matchMedia = jest.fn().mockReturnValue({ matches: isTouch })
    }
    const share = jest.fn().mockResolvedValue(undefined)
    const writeText = jest.fn().mockResolvedValue(undefined)
    beforeEach(() => {
      share.mockClear()
      writeText.mockClear()
      Object.assign(navigator, { share, clipboard: { writeText } })
    })

    it("opens the system sheet on phones", async () => {
      setPointer(true)
      renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })))

      expect(share).toHaveBeenCalledWith({
        title: "Shared Set",
        url: "http://localhost/shared/share-code-123"
      })
      expect(writeText).not.toHaveBeenCalled()
    })

    it("copies the link elsewhere", async () => {
      setPointer(false)
      renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })))

      expect(share).not.toHaveBeenCalled()
      expect(writeText).toHaveBeenCalledWith("http://localhost/shared/share-code-123")
    })
  })
})
