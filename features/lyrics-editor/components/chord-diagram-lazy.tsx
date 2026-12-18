"use client"

import dynamic from "next/dynamic"

// chord-diagram pulls in chordsheetjs and the chord database. Keeping it lazy
// keeps those libraries out of every route that merely imports the barrel.
export const ChordDiagram = dynamic(() => import("./chord-diagram").then((m) => m.ChordDiagram))
