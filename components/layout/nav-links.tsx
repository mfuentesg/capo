"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface NavItem {
  title: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  hideTitle?: boolean
  exact?: boolean
  /** Overrides the list's `prefetch`, e.g. false for a route that only redirects */
  prefetch?: boolean
}

interface NavLinksProps {
  items: NavItem[]
  variant?: "horizontal" | "vertical"
  onItemClick?: () => void
  /**
   * Prefetch each route's full data, not only its loading shell. Dashboard pages are dynamic,
   * so by default a click still waits for a server round trip (~300-500ms from far-away
   * clients). A full prefetch is cached by the router for 5 minutes, which makes the click
   * instant. Costs one extra server render per link per prefetch, so keep it for primary nav.
   */
  prefetch?: boolean
}

export function NavLinks({ items, variant = "horizontal", onItemClick, prefetch }: NavLinksProps) {
  const pathname = usePathname()

  const baseClasses = variant === "horizontal" ? "gap-2 rounded-full" : "w-full justify-start gap-3"

  return (
    <>
      {items.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(item.href + "/")
        const Icon = item.icon

        return (
          <Button
            key={item.href}
            asChild
            variant={isActive ? "secondary" : "ghost"}
            className={cn(baseClasses, isActive && "font-medium")}
          >
            <Link
              href={item.href}
              onClick={onItemClick}
              prefetch={item.prefetch ?? prefetch}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className={variant === "horizontal" ? "h-4 w-4" : "h-5 w-5"} />
              {!item.hideTitle && item.title}
            </Link>
          </Button>
        )
      })}
    </>
  )
}
