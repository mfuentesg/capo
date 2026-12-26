import { savePreference } from "@/lib/save-preference"

export function setThemeAction(theme: "light" | "dark" | "system") {
  return savePreference("theme", theme)
}
