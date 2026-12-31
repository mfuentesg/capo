import type { ReactNode } from "react"
import { render, screen } from "@testing-library/react"
import { SongActionsMenu } from "@/features/songs/components/song-actions-menu/song-actions-menu"
import type { Song } from "@/features/songs/types"

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock("next/dynamic", () => () => () => null)
jest.mock("@/features/teams/lite", () => ({ useTeams: () => ({ data: [] }) }))
jest.mock("@/features/songs", () => ({ useDeleteSong: () => ({ mutate: jest.fn() }) }))
jest.mock("@/features/songs/components/song-edit-dialog", () => ({ SongEditDialog: () => null }))
jest.mock("@/features/songs/components/transfer-to-team-dialog", () => ({
  TransferToTeamDialog: () => null
}))
jest.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: {
      common: { more: "More", cancel: "Cancel" },
      songs: {
        editDetails: "Edit Details",
        editLyrics: "Edit Lyrics",
        deleteSongConfirmDescription: "{title}",
        sections: {}
      }
    }
  })
}))
// The menu's content, without having to open it
jest.mock("@/components/ui/dropdown-menu", () => {
  const Pass = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  return {
    DropdownMenu: Pass,
    DropdownMenuContent: Pass,
    DropdownMenuItem: Pass,
    DropdownMenuSeparator: Pass,
    DropdownMenuTrigger: Pass
  }
})

function renderMenu(showEditDetails?: boolean) {
  render(
    <SongActionsMenu
      song={{ id: "s1", title: "Song" } as Song}
      onUpdate={jest.fn()}
      onDelete={jest.fn()}
      onTransferSuccess={jest.fn()}
      showEditDetails={showEditDetails}
    />
  )
}

describe("SongActionsMenu", () => {
  it("offers editing the details by default", () => {
    renderMenu()
    expect(screen.getByText("Edit Details")).toBeInTheDocument()
  })

  it("leaves it out where the details are edited in place", () => {
    renderMenu(false)
    expect(screen.queryByText("Edit Details")).not.toBeInTheDocument()
    expect(screen.getByText("Edit Lyrics")).toBeInTheDocument()
  })
})
