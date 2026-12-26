import { savePreference } from "@/lib/save-preference"

export type ChordHand = "right" | "left"

export function setChordHandAction(hand: ChordHand) {
  return savePreference("chordHand", hand)
}
