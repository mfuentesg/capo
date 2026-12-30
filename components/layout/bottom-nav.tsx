"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ListMusic, Music, Users } from "lucide-react"
import { useLocale } from "@/features/settings"
import { cn } from "@/lib/utils"

/** The main sections on a phone, one tap away. */
export function BottomNav() {
  const { t } = useLocale()
  const pathname = usePathname()

  const items = [
    { title: t.nav.songs, href: "/dashboard/songs", icon: Music },
    { title: t.nav.playlists, href: "/dashboard/playlists", icon: ListMusic },
    { title: t.nav.teams, href: "/dashboard/teams", icon: Users }
  ]

  return (
    <nav
      data-bottom-nav
      aria-label={t.nav.main}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map(({ title, href, icon: Icon }) => {
        const isActive = pathname === href || pathname.startsWith(href + "/")
        return (
          <Link
            key={href}
            href={href}
            prefetch
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium touch-manipulation transition-colors",
              isActive ? "text-primary" : "text-muted-foreground"
            )}
          >
            <Icon className="h-5 w-5" />
            {title}
          </Link>
        )
      })}
    </nav>
  )
}
