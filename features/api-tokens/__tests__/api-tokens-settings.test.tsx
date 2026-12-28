import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { LocaleProvider } from "@/features/settings"
import { ApiTokensSettings } from "../components/api-tokens-settings"
import {
  createApiToken,
  deleteApiToken,
  listApiTokens,
  regenerateApiToken,
  revokeApiToken
} from "../api/tokens"

// jsdom has no ResizeObserver; the Radix switch measures itself with it.
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

jest.mock("../api/tokens", () => ({
  createApiToken: jest.fn(),
  deleteApiToken: jest.fn(),
  listApiTokens: jest.fn(),
  regenerateApiToken: jest.fn(),
  revokeApiToken: jest.fn()
}))

jest.mock("@/features/teams/lite", () => ({
  useTeams: () => ({
    data: [
      { id: "t1", name: "Choir" },
      { id: "t2", name: "Band" }
    ]
  })
}))

const list = listApiTokens as jest.Mock
const create = createApiToken as jest.Mock
const revoke = revokeApiToken as jest.Mock
const regenerate = regenerateApiToken as jest.Mock
const remove = deleteApiToken as jest.Mock

const active = {
  id: "1",
  name: "laptop",
  created_at: "2026-01-02T00:00:00Z",
  last_used_at: null,
  revoked_at: null,
  include_personal: true,
  team_ids: null
}
const dead = {
  id: "2",
  name: "old phone",
  created_at: "2026-01-01T00:00:00Z",
  last_used_at: "2026-01-03T00:00:00Z",
  revoked_at: "2026-01-04T00:00:00Z",
  include_personal: false,
  team_ids: ["t1", "gone"]
}
const never = () => new Promise(() => {})

const renderIt = async () => {
  render(
    <LocaleProvider>
      <ApiTokensSettings />
    </LocaleProvider>
  )
  await screen.findByText("laptop")
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }))
const confirm = (name: string) =>
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name }))
const createNamed = (name: string) => {
  fireEvent.change(screen.getByLabelText("Token name"), { target: { value: name } })
  press("Create token")
}

describe("ApiTokensSettings", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    list.mockResolvedValue([active, dead])
  })

  it("offers revoke and regenerate on live tokens, delete on revoked ones", async () => {
    await renderIt()
    expect(screen.getByRole("button", { name: "Revoke token laptop" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Regenerate token laptop" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Delete token old phone" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Delete token laptop" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Revoke token old phone" })).toBeNull()
  })

  it("does not claim there are no tokens while still loading", () => {
    list.mockReturnValue(never())
    render(
      <LocaleProvider>
        <ApiTokensSettings />
      </LocaleProvider>
    )
    expect(screen.queryByText("No tokens yet.")).toBeNull()
  })

  it("adds a new token to the list without reloading it, and clears the secret on close", async () => {
    create.mockResolvedValue({ token: "capo_secret123", row: { ...active, id: "3", name: "ci" } })
    await renderIt()
    createNamed("ci")
    expect(await screen.findByDisplayValue("capo_secret123")).toHaveAttribute("readonly")
    expect(screen.getByText("ci")).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(1)
    press("Close")
    expect(screen.queryByDisplayValue("capo_secret123")).toBeNull()
  })

  it("marks a token revoked at once, and asks first", async () => {
    revoke.mockReturnValue(never())
    await renderIt()
    press("Revoke token laptop")
    expect(revoke).not.toHaveBeenCalled()
    confirm("Revoke")
    expect(revoke).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole("button", { name: "Delete token laptop" })).toBeDisabled()
    expect(screen.queryByRole("button", { name: "Revoke token laptop" })).toBeNull()
  })

  it("restores the token when revoking fails", async () => {
    revoke.mockRejectedValue(new Error("x"))
    await renderIt()
    press("Revoke token laptop")
    confirm("Revoke")
    expect(await screen.findByText("Could not revoke the token.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Revoke token laptop" })).toBeEnabled()
  })

  it("removes a deleted token at once, and restores it on failure", async () => {
    let fail: (e: Error) => void = () => {}
    remove.mockReturnValue(new Promise((_, reject) => (fail = reject)))
    await renderIt()
    press("Delete token old phone")
    confirm("Delete")
    await waitFor(() => expect(screen.queryByText("old phone")).toBeNull())
    fail(new Error("x"))
    expect(await screen.findByText("Could not delete the token.")).toBeInTheDocument()
    expect(screen.getByText("old phone")).toBeInTheDocument()
  })

  it("shows the new secret after regenerating", async () => {
    regenerate.mockResolvedValue({ token: "capo_fresh456", row: active })
    await renderIt()
    press("Regenerate token laptop")
    confirm("Regenerate")
    expect(await screen.findByDisplayValue("capo_fresh456")).toBeInTheDocument()
    expect(regenerate).toHaveBeenCalledWith("1")
  })

  it("hides a shown secret when its token is revoked", async () => {
    create.mockResolvedValue({ token: "capo_secret123", row: { ...active, id: "3", name: "ci" } })
    revoke.mockResolvedValue(undefined)
    await renderIt()
    createNamed("ci")
    await screen.findByDisplayValue("capo_secret123")
    press("Revoke token ci")
    confirm("Revoke")
    await waitFor(() => expect(screen.queryByDisplayValue("capo_secret123")).toBeNull())
  })

  it("shares only my songs unless teams are chosen", async () => {
    create.mockResolvedValue({ token: "capo_a", row: { ...active, id: "3", name: "ci" } })
    await renderIt()
    expect(screen.getByRole("switch", { name: "My songs" })).toBeChecked()
    expect(screen.getByRole("switch", { name: "Choir" })).not.toBeChecked()
    createNamed("ci")
    await screen.findByDisplayValue("capo_a")
    expect(create).toHaveBeenCalledWith("ci", { includePersonal: true, teamIds: [] })
  })

  it("creates a token for several teams, and needs at least one choice", async () => {
    create.mockResolvedValue({ token: "capo_b", row: { ...active, id: "3", name: "ci" } })
    await renderIt()
    fireEvent.change(screen.getByLabelText("Token name"), { target: { value: "ci" } })
    fireEvent.click(screen.getByRole("switch", { name: "My songs" }))
    expect(screen.getByRole("button", { name: "Create token" })).toBeDisabled()
    fireEvent.click(screen.getByRole("switch", { name: "Choir" }))
    fireEvent.click(screen.getByRole("switch", { name: "Band" }))
    press("Create token")
    await screen.findByDisplayValue("capo_b")
    expect(create).toHaveBeenCalledWith("ci", { includePersonal: false, teamIds: ["t1", "t2"] })
  })

  it("shows what each token can read", async () => {
    await renderIt()
    expect(screen.getByText("Reads: all your songs and teams")).toBeInTheDocument()
    expect(screen.getByText("Reads: Choir, a team you left")).toBeInTheDocument()
  })
})
