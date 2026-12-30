import type React from "react"
import { SharedNavbar } from "@/components/layout"

// Outside /dashboard on purpose: the chord library needs no account
export default function ChordsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="flex-1 pb-[var(--bottom-nav,0px)]">
      <SharedNavbar />
      {children}
    </main>
  )
}
