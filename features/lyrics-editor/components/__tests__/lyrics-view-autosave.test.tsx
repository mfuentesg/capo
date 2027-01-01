import { act, fireEvent, render, screen } from "@testing-library/react"
import es from "@/lib/i18n/locales/es.json"
import { LyricsView } from "../lyrics-view"

jest.mock("next/navigation", () => ({ useRouter: () => ({ back: jest.fn() }) }))
jest.mock("@/hooks/use-translation", () => ({ useTranslation: () => ({ t: es }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: es, locale: "es" }) }))
jest.mock("../song-editor", () => ({
  preloadSongEditor: jest.fn(),
  LazySongEditor: ({ content, onChange }: { content: string; onChange: (v: string) => void }) => (
    <>
      <output data-testid="editor-content">{content}</output>
      <textarea aria-label="editor" onChange={(e) => onChange(e.target.value)} />
    </>
  )
}))
jest.mock("@/features/songs", () => ({
  TagSelector: () => null,
  useTags: () => ({ data: [] }),
  useCreateTag: () => ({ mutate: jest.fn() }),
  useSetSongTags: () => ({ mutate: jest.fn() }),
  KeySelect: () => null,
  useUpsertUserPreferences: () => ({ mutate: jest.fn() })
}))

const song = { id: "s1", title: "Es Navidad", artist: "Someone", key: "G", bpm: 80, lyrics: "uno" }

beforeAll(() => {
  window.scrollTo = jest.fn()
})
beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const type = (text: string) =>
  fireEvent.change(screen.getByLabelText("editor"), { target: { value: text } })

it("does not reload the editor when a save finishes while typing", async () => {
  let finishSave = () => {}
  const onSaveLyrics = jest.fn(
    () => new Promise<void>((resolve) => (finishSave = () => resolve()))
  )
  render(<LyricsView song={song} onSaveLyrics={onSaveLyrics} initialEditing />)

  type("uno dos")
  await act(async () => {
    jest.advanceTimersByTime(1500)
  })
  expect(onSaveLyrics).toHaveBeenCalledWith("uno dos", expect.any(Function))

  type("uno dos tres")
  await act(async () => finishSave())

  // A change of content replaces the whole document and moves the caret to the start
  expect(screen.getByTestId("editor-content").textContent).toBe("uno")
})
