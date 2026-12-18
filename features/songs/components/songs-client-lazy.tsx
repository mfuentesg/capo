"use client"

import dynamic from "next/dynamic"

// SongsClient is the only songs component using react-resizable-panels. Behind next/dynamic
// (still server-rendered, chunk preloaded) routes that merely import the songs barrel, such as
// the single-song page, no longer download the resizable panes.
export const SongsClient = dynamic(() => import("./songs-client").then((m) => m.SongsClient))
