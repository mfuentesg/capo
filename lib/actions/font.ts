import { savePreference } from "@/lib/save-preference"
import type { UIFont } from "@/lib/font"

export function setFontAction(font: UIFont) {
  return savePreference("uiFont", font)
}
