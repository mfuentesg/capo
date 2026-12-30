"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"
import { CreateTeamForm } from "@/features/teams"

export function CreateTeamClient() {
  const { t } = useTranslation()
  return (
    <div className="min-h-screen bg-background px-4 pt-4 pb-16 sm:px-6 sm:pt-8 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Button variant="ghost" size="sm" asChild className="-ml-2.5 text-muted-foreground">
          <Link href="/dashboard/teams">
            <ArrowLeft />
            {t.invitations.backToTeams}
          </Link>
        </Button>
        <h1 className="mt-6 text-xl font-bold tracking-tight sm:mt-10 lg:text-2xl">
          {t.teams.createNewTeam}
        </h1>
        <CreateTeamForm />
      </div>
    </div>
  )
}
