"use client"

import dynamic from "next/dynamic"

// The draft sheet (and its dnd-kit sorting) is only needed once the sheet opens, but its
// trigger lives in the dashboard layout. Loading it lazily keeps dnd-kit out of the
// first-load bundle of every dashboard route.
export const PlaylistDraft = dynamic(() => import("./playlist-draft").then((m) => m.PlaylistDraft))
