"use client"

import { useTranslation } from "@/hooks/use-translation"
import type { Tables } from "@/lib/supabase/database.types"
import { formatDate } from "@/lib/utils"

interface TeamInfoSectionProps {
  team: Tables<"teams">
}

export function TeamInfoSection({ team }: TeamInfoSectionProps) {
  const { t, locale } = useTranslation()
  return (
    <section>
      <h2 className="text-lg font-bold tracking-tight">{t.teams.teamInformation}</h2>
      <dl className="mt-4 text-sm sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-x-6">
        <dt className="text-muted-foreground">{t.teams.created}</dt>
        <dd>{formatDate(team.created_at, locale)}</dd>
      </dl>
    </section>
  )
}
