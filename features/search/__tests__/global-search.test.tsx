import { act, fireEvent, render, screen } from "@testing-library/react"
import { useAllPlaylists } from "@/features/playlists/lite"
import { useAllSongs } from "@/features/songs/lite"
import en from "@/lib/i18n/locales/en.json"
import { GlobalSearch } from "../components/global-search"
import { GlobalSearchDialog } from "../components/global-search-dialog"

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
  useLocale: () => ({ locale: "en", t: jest.requireActual<object>("@/lib/i18n/locales/en.json") })
}))
jest.mock("@/features/songs/lite", () => ({ useAllSongs: jest.fn() }))
jest.mock("@/features/playlists/lite", () => ({ useAllPlaylists: jest.fn() }))
jest.mock("@/features/app-context", () => ({ useAppContext: () => ({ teams: [] }) }))

const songs = [
  { id: "a", title: "First", artist: "x", key: "C", bpm: 0 },
  { id: "b", title: "Second", artist: "y", key: "D", bpm: 0 }
]

const playlists = [
  { id: "p1", name: "Reunión de domingo", songs: ["a"], date: "2027-01-03" },
  { id: "p2", name: "Archived", songs: [], archivedAt: "2026-01-01" }
]

const type = (value: string) => {
  const input = screen.getByRole("combobox")
  fireEvent.change(input, { target: { value } })
  act(() => void jest.advanceTimersByTime(300))
  return input
}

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
  ;(useAllPlaylists as jest.Mock).mockReturnValue({ data: playlists })
})

describe("GlobalSearch shortcut", () => {
  const press = (init: KeyboardEventInit) =>
    act(() => void fireEvent.keyDown(window, { key: "k", ...init }))
  const asPlatform = (platform: string) =>
    Object.defineProperty(navigator, "platform", { value: platform, configurable: true })

  it("toggles with Ctrl+K outside Apple devices", () => {
    asPlatform("Win32")
    render(<GlobalSearch />)

    press({ ctrlKey: true })
    expect(screen.getByTestId("search-dialog")).toBeInTheDocument()
    press({ ctrlKey: true })
    expect(screen.queryByTestId("search-dialog")).not.toBeInTheDocument()
  })

  it("takes ⌘K on a Mac and leaves Ctrl+K to the editor", () => {
    asPlatform("MacIntel")
    render(<GlobalSearch />)

    press({ ctrlKey: true })
    expect(screen.queryByTestId("search-dialog")).not.toBeInTheDocument()
    press({ metaKey: true })
    expect(screen.getByTestId("search-dialog")).toBeInTheDocument()
  })

  it("stays closed while a new song is being written", () => {
    asPlatform("MacIntel")
    window.history.replaceState(null, "", "/dashboard/songs?song=new")
    render(<GlobalSearch />)

    press({ metaKey: true })
    expect(screen.queryByTestId("search-dialog")).not.toBeInTheDocument()
  })
})

describe("GlobalSearchDialog", () => {
  it("opens the song picked with the arrows and Enter", () => {
    const onClose = jest.fn()
    render(<GlobalSearchDialog onClose={onClose} />)

    const input = screen.getByRole("combobox")
    fireEvent.keyDown(input, { key: "ArrowDown" })
    fireEvent.keyDown(input, { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/songs/b")
    expect(onClose).toHaveBeenCalled()
  })

  it("replaces the history entry when switching from another song", () => {
    pathname = "/dashboard/songs/a"
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    fireEvent.click(screen.getByText("Second"))

    expect(replace).toHaveBeenCalledWith("/dashboard/songs/b")
    expect(push).not.toHaveBeenCalled()
  })

  it("has the first result ready for Enter once a search comes back", () => {
    jest.useFakeTimers()
    ;(useAllSongs as jest.Mock).mockImplementation((query?: string) => ({
      data: query ? [{ id: "c", title: "Found", artist: "z", key: "E", bpm: 0 }] : songs
    }))
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    const input = screen.getByRole("combobox")
    fireEvent.change(input, { target: { value: "fou" } })
    act(() => void jest.advanceTimersByTime(300))
    fireEvent.keyDown(input, { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/songs/c")
    jest.useRealTimers()
  })

  it("closes, without opening a song, on Enter over the close button", () => {
    const onClose = jest.fn()
    render(<GlobalSearchDialog onClose={onClose} />)

    const close = screen.getByRole("button", { name: en.common.close })
    fireEvent.keyDown(close, { key: "Enter" })
    fireEvent.click(close)

    expect(push).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it("does not open an old result for a query still being searched", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    const input = screen.getByRole("combobox")
    fireEvent.change(input, { target: { value: "zzz" } })
    fireEvent.keyDown(input, { key: "Enter" })

    expect(push).not.toHaveBeenCalled()
  })
})

describe("GlobalSearchDialog playlists and pages", () => {
  beforeEach(() => {
    jest.useFakeTimers()
    // Nothing but a lyrics match comes back from the server
    ;(useAllSongs as jest.Mock).mockImplementation((query?: string) => ({
      data: query ? [songs[0]] : songs
    }))
  })
  afterEach(() => jest.useRealTimers())

  it("opens a playlist found by name, accents aside", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    fireEvent.keyDown(type("reunion dom"), { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/playlists?playlist=p1")
  })

  it("leaves archived playlists out", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    expect(screen.getByText("Reunión de domingo")).toBeInTheDocument()
    expect(screen.queryByText("Archived")).not.toBeInTheDocument()
  })

  it.each([
    ["chords", "/chords"],
    ["settings", "/dashboard/settings"],
    ["theme", "/dashboard/settings"]
  ])("goes to a page typed as %s, ahead of a lyrics match", (query, href) => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    fireEvent.keyDown(type(query), { key: "Enter" })

    expect(push).toHaveBeenCalledWith(href)
  })

  it("keeps a song found by its title first", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    fireEvent.keyDown(type("first"), { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/songs/a")
  })
})

describe("GlobalSearchDialog on a touch screen", () => {
  const original = window.matchMedia
  beforeEach(() => {
    window.matchMedia = (query: string) =>
      ({ matches: query === "(pointer: coarse)" }) as MediaQueryList
  })
  afterEach(() => {
    window.matchMedia = original
  })

  it("does not call the keyboard back when a finger passes over the results", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)
    const input = screen.getByRole("combobox")
    input.focus()
    const focus = jest.spyOn(input, "focus")

    fireEvent.pointerMove(screen.getByText("Second"))

    expect(focus).not.toHaveBeenCalled()
  })

  it("puts the keyboard away when the results are scrolled", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)
    const input = screen.getByRole("combobox")
    input.focus()

    fireEvent.touchMove(screen.getByText("Second"), {
      changedTouches: [{ clientX: 0, clientY: 0 }]
    })

    expect(input).not.toHaveFocus()
  })
})
