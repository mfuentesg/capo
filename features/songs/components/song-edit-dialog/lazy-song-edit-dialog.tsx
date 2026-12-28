"use client"

import { useState, type ComponentProps } from "react"
import dynamic from "next/dynamic"
import type { SongEditDialog as Dialog } from "./song-edit-dialog"

const LoadedDialog = dynamic(() => import("./song-edit-dialog").then((m) => m.SongEditDialog), {
  ssr: false
})

/** Downloads the form libraries only once the dialog is opened; stays mounted to animate out. */
export function SongEditDialog(props: ComponentProps<typeof Dialog>) {
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)

  return wasOpened ? <LoadedDialog {...props} /> : null
}
