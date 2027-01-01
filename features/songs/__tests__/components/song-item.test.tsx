import { render } from "@testing-library/react"
import { SongItem } from "@/features/songs/components/song-item/song-item"

jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    t: {
      common: { me: "Me" },
      songs: {
        scheduled: "Scheduled {date}",
        addToSelection: "Select for a playlist",
        removeFromSelection: "Remove from selection"
      }
    }
  })
}))

const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()

// ownership must be set so ownershipLabel is computed as non-null inside SongItem
const mockSong = {
  id: "1",
  title: "Amazing Grace",
  artist: "John Newton",
  key: "G",
  bpm: 80,
  ownership: { type: "team" as const, teamId: "t1", teamName: "Worship", teamIcon: null }
}

it("renders a colored chip with dot when bucketColor and ownershipLabel are provided", () => {
  const { container } = render(
    <SongItem
      song={mockSong}
      isSelected={false}
      isInCart={false}
      bucketColor="#6366f1"
      onSelect={jest.fn()}
      onToggleCart={jest.fn()}
    />
  )
  const dot = container.querySelector("[data-testid='ownership-dot']")
  expect(dot).toBeInTheDocument()
})

it("renders no left border style when bucketColor is provided", () => {
  const { container } = render(
    <SongItem
      song={mockSong}
      isSelected={false}
      isInCart={false}
      bucketColor="#6366f1"
      onSelect={jest.fn()}
      onToggleCart={jest.fn()}
    />
  )
  const outerDiv = container.firstChild as HTMLElement
  expect(outerDiv?.style.borderLeftColor).toBe("")
})

it("renders no frequency badge when the song has never been played", () => {
  const { queryByText } = render(
    <SongItem
      song={mockSong}
      isSelected={false}
      isInCart={false}
      onSelect={jest.fn()}
      onToggleCart={jest.fn()}
    />
  )
  expect(queryByText(/ago/)).not.toBeInTheDocument()
})

it("renders a frequency badge with count and last-played label when provided", () => {
  const { getByText } = render(
    <SongItem
      song={mockSong}
      isSelected={false}
      isInCart={false}
      frequency={{
        count: 3,
        isRecentlyPlayed: false,
        lastPlayedDate: null,
        upcomingDate: "2099-01-04"
      }}
      onSelect={jest.fn()}
      onToggleCart={jest.fn()}
    />
  )
  expect(getByText(/^Scheduled .*Jan 4, 2099$/)).toBeInTheDocument()
})

it("applies the warning style to the frequency badge when recently played", () => {
  const { getByText } = render(
    <SongItem
      song={mockSong}
      isSelected={false}
      isInCart={false}
      frequency={{ count: 2, isRecentlyPlayed: true, lastPlayedDate: threeDaysAgo }}
      onSelect={jest.fn()}
      onToggleCart={jest.fn()}
    />
  )
  expect(getByText("2× · 3 days ago").className).toContain("amber")
})

it("shows an old last play in place of a warning, even without a recent one", () => {
  const twoMonthsAgo = new Date(Date.now() - 65 * 24 * 60 * 60 * 1000).toISOString()
  const { getByText } = render(
    <SongItem
      song={mockSong}
      isSelected={false}
      isInCart={false}
      frequency={{ count: 4, isRecentlyPlayed: false, lastPlayedDate: twoMonthsAgo }}
      onSelect={jest.fn()}
      onToggleCart={jest.fn()}
    />
  )
  expect(getByText("4× · 2 mo. ago").className).not.toContain("amber")
})
