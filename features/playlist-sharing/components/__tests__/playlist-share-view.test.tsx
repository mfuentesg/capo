import { render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { PlaylistShareView } from "../playlist-share-view"
import { LocaleProvider } from "@/features/settings"
import { AppContextProvider } from "@/features/app-context"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { PlaylistWithSongs } from "@/features/playlists"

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
  LyricsView: () => null,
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
  it("renders songs in server-provided order for view-only playlist", () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    const songButtons = screen.getAllByRole("button", { name: /Song/ })
    expect(songButtons.map((btn) => btn.getAttribute("aria-label"))).toEqual([
      "Second Song Artist B",
      "First Song Artist A"
    ])
  })

  // A line of its own appeared late, pushed the actions down and became the largest paint
  it("says it works offline with a badge next to the others, adding no line", async () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    const notice = await screen.findByText("Available offline")
    expect(notice.parentElement).toBe(screen.getByText("Shared playlist").parentElement)
  })

  it("renders share button when shareCode is present", () => {
    renderWithProviders(<PlaylistShareView playlist={viewOnlyPlaylist} />)

    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument()
  })

  it("shows Guest Editing badge when allowGuestEditing is true", () => {
    renderWithProviders(<PlaylistShareView playlist={guestEditingPlaylist} />)

    expect(screen.getByText("Guest Editing")).toBeInTheDocument()
  })

  it("renders songs with draggable layout when guest editing is enabled", () => {
    renderWithProviders(<PlaylistShareView playlist={guestEditingPlaylist} />)

    expect(screen.getByText("Second Song")).toBeInTheDocument()
    expect(screen.getByText("First Song")).toBeInTheDocument()
  })
})
