"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus, Mail } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"

export function TeamsHeader() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-xl font-bold tracking-tight lg:text-2xl">{t.teams.title}</h1>
      <div className="flex items-center gap-1 sm:gap-2">
        <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" asChild>
          <Link href="/dashboard/invitations" aria-label={t.nav.invitations}>
            <Mail />
            <span className="hidden sm:inline">{t.nav.invitations}</span>
          </Link>
        </Button>
        <Button size="sm" className="rounded-full" asChild>
          <Link href="/dashboard/teams/new">
            <Plus />
            {t.teams.createTeam}
          </Link>
        </Button>
      </div>
    </div>
  )
}
