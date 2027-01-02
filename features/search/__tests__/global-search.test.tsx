import { act, fireEvent, render, screen } from "@testing-library/react"
import { useAllPlaylists } from "@/features/playlists/lite"
import { useAllSongs, useSongSearchTexts } from "@/features/songs/lite"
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
jest.mock("@/features/songs/lite", () => ({
  useAllSongs: jest.fn(),
  useSongSearchTexts: jest.fn()
}))
jest.mock("@/features/playlists/lite", () => ({ useAllPlaylists: jest.fn() }))
jest.mock("@/features/app-context", () => {
  const teams = [{ id: "t1", name: "Youth Band" }]
  return { useAppContext: () => ({ teams }) }
})

const songs = [
  { id: "a", title: "First", artist: "x", key: "C", bpm: 0 },
  { id: "b", title: "Second", artist: "y", key: "D", bpm: 0 }
]

const texts = [
  // "retreat" and "theme" are only sung; the chord splits "corazón"
  {
    id: "a",
    lyrics: "{c: Verse}\n[C]retreat theme chords settings youth add song create playlist",
    notes: ""
  },
  { id: "b", lyrics: "Te entrego mi cora[G]zón", notes: "" }
]

const playlists = [
  { id: "p1", name: "Reunión de domingo", songs: ["a"], date: "2027-01-03" },
  { id: "p2", name: "Old retreat", songs: [], archivedAt: "2026-01-01" }
]

const type = (value: string) => {
  const input = screen.getByRole("combobox")
  fireEvent.change(input, { target: { value } })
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
  ;(useSongSearchTexts as jest.Mock).mockReturnValue({ data: texts })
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

  it("has the first result ready for Enter as soon as it is typed", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    fireEvent.keyDown(type("sec"), { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/songs/b")
  })

  it("finds a word that a chord splits, and shows the line it is in", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    const input = type("corazon")

    expect(screen.getByText("Te entrego mi corazón")).toBeInTheDocument()
    fireEvent.keyDown(input, { key: "Enter" })
    expect(push).toHaveBeenCalledWith("/dashboard/songs/b")
  })

  it("does not claim there are no results while the lyrics are still loading", () => {
    ;(useSongSearchTexts as jest.Mock).mockReturnValue({ data: undefined, isPending: true })
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    type("corazon")

    expect(screen.getByRole("status")).toBeInTheDocument()
    expect(screen.queryByText(/Nothing matches/)).not.toBeInTheDocument()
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
})

describe("GlobalSearchDialog playlists and pages", () => {
  it("opens a playlist found by name, accents aside", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    fireEvent.keyDown(type("reunion dom"), { key: "Enter" })

    expect(push).toHaveBeenCalledWith("/dashboard/playlists?playlist=p1")
  })

  it("keeps archived playlists out until they are searched for", () => {
    render(<GlobalSearchDialog onClose={jest.fn()} />)

    expect(screen.getByText("Reunión de domingo")).toBeInTheDocument()
    expect(screen.queryByText("Old retreat")).not.toBeInTheDocument()

    fireEvent.keyDown(type("retreat"), { key: "Enter" })

    expect(screen.getByText(en.search.archived)).toBeInTheDocument()
    expect(push).toHaveBeenCalledWith("/dashboard/playlists?playlist=p2")
  })

  it.each([
    ["chords", "/chords"],
    ["settings", "/dashboard/settings"],
    ["theme", "/dashboard/settings"],
    ["youth", "/dashboard/teams/t1"],
    ["add song", "/dashboard/songs?song=new"],
    ["create playlist", "/dashboard/playlists?playlist=new"]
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
