"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"

interface TeamsEmptyStateProps {
  searchQuery: string
}

export function TeamsEmptyState({ searchQuery }: TeamsEmptyStateProps) {
  const { t } = useTranslation()
  return (
    <div className="py-6 sm:py-10">
      <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-4xl">
        {searchQuery ? t.teams.noTeamsFound : t.teams.noTeamsYet}
      </h2>
      <p className="mt-3 max-w-md text-muted-foreground">
        {searchQuery ? t.common.tryDifferentSearch : t.teams.noTeamsYetDescription}
      </p>
      {!searchQuery && (
        <Button size="lg" className="mt-6 rounded-full" asChild>
          <Link href="/dashboard/teams/new">
            <Plus />
            {t.teams.createTeam}
          </Link>
        </Button>
      )}
    </div>
  )
}
