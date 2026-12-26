import { savePreference } from "@/lib/save-preference"
import type { Palette } from "@/lib/palette"

export function setPaletteAction(palette: Palette) {
  return savePreference("palette", palette)
}
