import { act, fireEvent, render, screen } from "@testing-library/react"
import { SongSearch } from "../../components/song-search/song-search"
import { SongSearchDialog } from "../../components/song-search/song-search-dialog"
import { useAllSongs } from "../../hooks/use-songs"

const push = jest.fn()
const replace = jest.fn()
let pathname = "/dashboard/playlists"

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => pathname
}))
jest.mock("next/dynamic", () => () => {
  return function DialogStub() {
    return <div data-testid="search-dialog" />
  }
})
jest.mock("@/features/settings", () => ({
  useLocale: () => ({
    t: {
      common: { close: "Close", loading: "Loading", tryDifferentSearch: "Try again" },
      songs: {
        searchPlaceholder: "Search songs",
        recentlyAdded: "Recently added",
        nothingMatches: "Nothing matches {query}"
      }
    }
  })
}))
jest.mock("../../hooks/use-songs", () => ({ useAllSongs: jest.fn() }))

const songs = [
  { id: "a", title: "First", artist: "x", key: "C", bpm: 0 },
  { id: "b", title: "Second", artist: "y", key: "D", bpm: 0 }
]

// cmdk measures its list and scrolls to the selection; jsdom does neither
beforeAll(() => {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView = () => {}
})

beforeEach(() => {
  jest.clearAllMocks()
  pathname = "/dashboard/playlists"
  window.history.replaceState(null, "", "/")
  ;(useAllSongs as jest.Mock).mockReturnValue({ data: songs })
})

describe("SongSearch shortcut", () => {
  const press = (init: KeyboardEventInit) =>
    act(() => void fireEvent.keyDown(window, { key: "k", ...init }))
  const asPlatform = (platform: string) =>
    Object.defineProperty(navigator, "platform", { value: platform, configurable: true })

  it("toggles with Ctrl+K outside Apple devices", () => {
    asPlatform("Win32")
    render(<SongSearch />)

    press({ ctrlKey: true })
    expect(screen.getByTestId("search-dialog")).toBeInTheDocument()
    press({ ctrlKey: true })
    expect(screen.queryByTestId("search-dialog")).not.toBeInTheDocument()
  })

  it("takes ⌘K on a Mac and leaves Ctrl+K to the editor", () => {
    asPlatform("MacIntel")
    render(<SongSearch />)

    press({ ctrlKey: true })
    expect(screen.queryByTestId("search-dialog")).not.toBeInTheDocument()
    press({ metaKey: true })
    expect(screen.getByTestId("search-dialog")).toBeInTheDocument()
  })

  it("stays closed while a new song is being written", () => {
    asPlatform("MacIntel")
    window.history.replaceState(null, "", "/dashboard/songs?song=new")
    render(<SongSearch />)

    press({ metaKey: true })
    expect(screen.queryByTestId("search-dialog")).not.toBeInTheDocument()
  })
})

describe("SongSearchDialog", () => {
  it("opens the song picked with the arrows and Enter", () => {
    const onClose = jest.fn()
    render(<SongSearchDialog onClose={onClose} />)

    const input = screen.getByRole("combobox")
    fireEvent.keyDown(input, { key: "ArrowDown" })
    fireEvent.keyDown(input, { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/songs/b")
    expect(onClose).toHaveBeenCalled()
  })

  it("replaces the history entry when switching from another song", () => {
    pathname = "/dashboard/songs/a"
    render(<SongSearchDialog onClose={jest.fn()} />)

    fireEvent.click(screen.getByText("Second"))

    expect(replace).toHaveBeenCalledWith("/dashboard/songs/b")
    expect(push).not.toHaveBeenCalled()
  })

  it("has the first result ready for Enter once a search comes back", () => {
    jest.useFakeTimers()
    ;(useAllSongs as jest.Mock).mockImplementation((query?: string) => ({
      data: query ? [{ id: "c", title: "Found", artist: "z", key: "E", bpm: 0 }] : songs
    }))
    render(<SongSearchDialog onClose={jest.fn()} />)

    const input = screen.getByRole("combobox")
    fireEvent.change(input, { target: { value: "fou" } })
    act(() => void jest.advanceTimersByTime(300))
    fireEvent.keyDown(input, { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/songs/c")
    jest.useRealTimers()
  })

  it("closes, without opening a song, on Enter over the close button", () => {
    const onClose = jest.fn()
    render(<SongSearchDialog onClose={onClose} />)

    const close = screen.getByRole("button", { name: "Close" })
    fireEvent.keyDown(close, { key: "Enter" })
    fireEvent.click(close)

    expect(push).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it("does not open an old result for a query still being searched", () => {
    render(<SongSearchDialog onClose={jest.fn()} />)

    const input = screen.getByRole("combobox")
    fireEvent.change(input, { target: { value: "zzz" } })
    fireEvent.keyDown(input, { key: "Enter" })

    expect(push).not.toHaveBeenCalled()
  })
})
