import { sungLine } from "../sung-line"

describe("sungLine", () => {
  it.each([
    ["[G]Sublime [D]gracia", "Sublime gracia"],
    ["Santo (C G F) es el Señor", "Santo es el Señor"],
    ["Toma (recibe) mi vida", "Toma (recibe) mi vida"],
    ["Declaro hoy, que sano soy (Redoble x 5)", "Declaro hoy, que sano soy"],
    ["Jesús borró nuestra maldad (X2)", "Jesús borró nuestra maldad"],
    ["//Cantad, cantad// (sube a A mayor en el coro)", "Cantad, cantad"],
    ["San_to", "San_to"],
    ["Santo (solo Tú)", "Santo (solo Tú)"],
    ["(Solo a Ti)", "(Solo a Ti)"],
    ["(baja tu gloria)", "(baja tu gloria)"],
    ["Gloria (mi alabanza sube a Ti)", "Gloria (mi alabanza sube a Ti)"],
    ["Santo (solo de piano)", "Santo"]
  ])("%s", (input, sung) => expect(sungLine(input)).toBe(sung))

  it.each([
    "C  G  Am  F",
    "| | |",
    "- - | - -",
    "| D/F# | A7M(9) |",
    "( C G F )",
    "[C] [G]",
    "e|---0---2---|",
    "x2"
  ])("%s has nothing to sing", (input) => expect(sungLine(input)).toBeNull())

  it("keeps a blank line as blank", () => expect(sungLine("   ")).toBe(""))
})
