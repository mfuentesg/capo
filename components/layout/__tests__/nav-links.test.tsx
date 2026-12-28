import { render } from "@testing-library/react"
import { NavLinks } from "../nav-links"

const prefetches = new Map<string, boolean | undefined>()

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, prefetch }: { href: string; prefetch?: boolean }) => {
    prefetches.set(href, prefetch)
    return null
  }
}))
jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard/songs" }))

const Icon = () => null

describe("NavLinks", () => {
  it("lets a single item opt out of prefetching", () => {
    render(
      <NavLinks
        prefetch
        items={[
          { title: "Home", href: "/dashboard", icon: Icon, prefetch: false },
          { title: "Songs", href: "/dashboard/songs", icon: Icon }
        ]}
      />
    )
    expect(prefetches.get("/dashboard")).toBe(false)
    expect(prefetches.get("/dashboard/songs")).toBe(true)
  })
})
