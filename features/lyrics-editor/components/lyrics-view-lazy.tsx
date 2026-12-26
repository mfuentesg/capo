"use client"

import dynamic from "next/dynamic"

// LyricsView pulls in chordsheetjs, the chord database and the chord diagram
// (~150KB gzip) but is only rendered on a few routes, so it is split out of the
// feature barrel: importing "@/features/lyrics-editor" no longer adds those
// libraries to routes that never show lyrics.
//
// next/dynamic (not React.lazy) so the chunk is preloaded when the page that
// renders it is server-rendered, instead of being discovered during hydration.
// It does not forward refs: LyricsViewHandle.requestClose is currently unused by
// every consumer; import "./lyrics-view" directly if a ref is ever needed.
export const LyricsView = dynamic(() => import("./lyrics-view").then((m) => m.LyricsView), {
  loading: () => <div aria-busy="true" className="min-h-[50vh]" />
})

/** Fetches the chunk ahead of use, so it can be stored for offline use */
export const preloadLyricsView = () => import("./lyrics-view").then(() => undefined)
