import { render } from "@testing-library/react"
import { PlaylistDraftItem } from "@/features/playlist-draft/components/playlist-draft-item"

jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    t: {
      common: {
        removeSong: "Remove song"
      }
    }
  })
}))

const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()

const mockSong = {
  id: "1",
  title: "Amazing Grace",
  artist: "John Newton",
  key: "G",
  bpm: 80
}

it("renders no frequency badge when the song has never been played", () => {
  const { queryByText } = render(
    <PlaylistDraftItem song={mockSong} index={0} onRemove={jest.fn()} />
  )
  expect(queryByText(/ago/)).not.toBeInTheDocument()
})

it("renders a frequency badge with count and last-played label when provided", () => {
  const { getByText } = render(
    <PlaylistDraftItem
      song={mockSong}
      index={0}
      frequency={{ count: 2, isRecentlyPlayed: true, lastPlayedDate: threeDaysAgo }}
      onRemove={jest.fn()}
    />
  )
  expect(getByText("2× · 3 days ago")).toBeInTheDocument()
})

it("applies the warning style to the frequency badge when recently played", () => {
  const { getByText } = render(
    <PlaylistDraftItem
      song={mockSong}
      index={0}
      frequency={{ count: 2, isRecentlyPlayed: true, lastPlayedDate: threeDaysAgo }}
      onRemove={jest.fn()}
    />
  )
  expect(getByText("2× · 3 days ago").className).toContain("amber")
})
