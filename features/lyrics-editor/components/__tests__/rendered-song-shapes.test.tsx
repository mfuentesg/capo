import * as React from "react"
import { render } from "@testing-library/react"
import { RenderedSong } from "../rendered-song"

const mockDiagram = jest.fn()
jest.mock("next/dynamic", () => () => (props: Record<string, unknown>) => {
  mockDiagram(props)
  return null
})
jest.mock("@/features/settings", () => ({
  useLocale: () => ({ t: jest.requireActual<object>("@/lib/i18n/locales/en.json") })
}))

describe("RenderedSong chord shapes", () => {
  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })

  it.each(["[Gm]hi", "{soc}\n[Gm]hi\n{eoc}"])("hands lyrics to the diagram for %j", (lyrics) => {
    const onLyricsChange = jest.fn()
    render(
      <RenderedSong
        lyrics={lyrics}
        transpose={0}
        capo={0}
        fontSize={1}
        onLyricsChange={onLyricsChange}
      />
    )
    expect(mockDiagram).toHaveBeenLastCalledWith(
      expect.objectContaining({ lyrics, onLyricsChange })
    )
  })
})
