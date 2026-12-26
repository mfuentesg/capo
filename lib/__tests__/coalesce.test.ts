import { createCoalescer } from "../coalesce"

describe("createCoalescer", () => {
  it("merges calls made while one is running, and keeps keys apart", async () => {
    const release: Array<() => void> = []
    const run = jest.fn(
      (value: string[]) => new Promise<string>((r) => release.push(() => r(value.join(""))))
    )
    const send = createCoalescer<string[], string>((a, b) => [...a, ...b])

    const first = send("x", ["a"], run)
    await Promise.resolve()
    await Promise.resolve()
    const second = send("x", ["b"], run)
    const third = send("x", ["c"], run)
    void send("y", ["z"], run)
    await new Promise((r) => setTimeout(r))
    release[0]()
    release[1]()
    await new Promise((r) => setTimeout(r))
    release[2]()

    expect(await first).toBe("a")
    expect(await second).toBe("bc")
    expect(await third).toBe("bc")
    expect(run).toHaveBeenCalledTimes(3)
  })
})
