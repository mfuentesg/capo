import { act, renderHook } from "@testing-library/react"
import { useUrlParam } from "../use-url-param"

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search)
}))

describe("useUrlParam", () => {
  it("does not hand Next its own history state back when replacing", () => {
    window.history.replaceState({ __NA: true }, "", "/songs?song=new")
    const replace = jest.spyOn(window.history, "replaceState")
    const { result } = renderHook(() => useUrlParam("song"))

    act(() => result.current.open("abc"))

    expect(replace.mock.calls[0][0]).not.toHaveProperty("__NA")
    expect(window.location.search).toBe("?song=abc")
    replace.mockRestore()
  })
})
