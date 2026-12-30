import { spellChordsInHtml, spellForKey } from "../utils/chord-spelling"

describe("chord spelling", () => {
  it("uses flats in flat keys, bass included", () => {
    expect(spellForKey("A#", "F")).toBe("Bb")
    expect(spellForKey("D#m7/A#", "Cm")).toBe("Ebm7/Bb")
  })

  it("uses sharps in sharp keys", () => {
    expect(spellForKey("Gb", "D")).toBe("F#")
  })

  it("leaves text alone without a key, and only touches chords in markup", () => {
    expect(spellForKey("A#", "")).toBe("A#")
    expect(spellChordsInHtml('A# <span class="chord">A#</span>', "F")).toBe(
      'A# <span class="chord">Bb</span>'
    )
  })
})
