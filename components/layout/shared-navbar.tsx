"use client"

import Link from "next/link"
import { useState } from "react"
import { Music, ListMusic, Users } from "lucide-react"
import { OptimizedLogo } from "@/components/optimized-logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer"
import { NavLinks } from "@/components/layout/nav-links"
import { LanguageSwitcher } from "@/components/layout/language-switcher"
import { UserProfileMenu } from "@/components/layout/user-profile-menu"
import { Button } from "@/components/ui/button"
import { useLocale } from "@/features/settings"
import { useUser, useSignInWithGoogle } from "@/features/auth"

export function SharedNavbar() {
  const { t } = useLocale()
  const { data: user } = useUser()
  const { mutate: signIn, isPending: isSigningIn } = useSignInWithGoogle()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const navItems = [
    { title: t.nav.songs, href: "/dashboard/songs", icon: Music },
    { title: t.nav.playlists, href: "/dashboard/playlists", icon: ListMusic },
    { title: t.nav.teams, href: "/dashboard/teams", icon: Users }
  ]

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background lg:bg-background/80 lg:backdrop-blur-sm">
      <div className="flex h-16 items-center px-4 sm:px-6 lg:px-8">
        {!!user && <MobileNavDrawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} />}

        <Link
          href={user ? "/dashboard/songs" : "/"}
          prefetch={user ? false : undefined}
          className="mr-6 flex items-center lg:mr-8"
        >
          <OptimizedLogo
            name="capo-text"
            alt={t.common.capoLogo}
            width={80}
            height={24}
            priority
            className="dark:invert"
          />
        </Link>

        {!!user && (
          <nav className="hidden items-center gap-1 md:flex">
            <NavLinks items={navItems} variant="horizontal" />
          </nav>
        )}

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {!user && <ThemeToggle />}
          {!user && <LanguageSwitcher />}
          {!!user ? (
            <UserProfileMenu />
          ) : (
            <Button size="sm" onClick={() => signIn()} disabled={isSigningIn}>
              {t.auth.login}
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
