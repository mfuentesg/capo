import { fireEvent, render, screen } from "@testing-library/react"
import { CapoStepper } from "../capo-stepper"

jest.mock("@/features/settings", () => ({
  useLocale: () => ({ t: { songs: { capo: "Capo" } } })
}))

function renderStepper(value: number, shapeKey = "E") {
  const capo = {
    value,
    increase: jest.fn(),
    decrease: jest.fn(),
    isAtMin: () => value === 0,
    isAtMax: () => value >= 12
  }
  render(<CapoStepper capo={capo} shapeKey={shapeKey} />)
  return capo
}

const down = () => screen.getByRole("button", { name: "Capo −1" })
const up = () => screen.getByRole("button", { name: "Capo +1" })

describe("CapoStepper", () => {
  it("shows the fret and the key of the shapes being played", () => {
    renderStepper(3)
    expect(screen.getByText("Capo 3")).toBeInTheDocument()
    expect(screen.getByText("E")).toBeInTheDocument()
  })

  it("moves the capo one fret at a time", () => {
    const capo = renderStepper(3)
    fireEvent.click(up())
    fireEvent.click(down())
    expect(capo.increase).toHaveBeenCalledTimes(1)
    expect(capo.decrease).toHaveBeenCalledTimes(1)
  })

  it("cannot go below the nut", () => {
    renderStepper(0)
    expect(down()).toBeDisabled()
    expect(up()).toBeEnabled()
  })

  it("works for a song without a key", () => {
    renderStepper(2, "")
    expect(screen.getByText("Capo 2")).toBeInTheDocument()
  })
})
