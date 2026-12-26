import { savePreference } from "@/lib/save-preference"
import type { ViewFilter } from "./types"

export const setSelectedTeamId = (teamId: string) => savePreference("selectedTeamId", teamId)

export const unsetSelectedTeamId = () => savePreference("selectedTeamId", null)

export const setViewFilterCookie = (type: ViewFilter["type"]) =>
  savePreference("viewFilter", type === "all" ? null : type)
