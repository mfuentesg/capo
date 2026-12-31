"use client"

import { Input } from "@/components/ui/input"
import { Search, X } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"

interface TeamsSearchProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export function TeamsSearch({ value, onChange, placeholder }: TeamsSearchProps) {
  const { t } = useTranslation()

  return (
    <div className="relative sm:max-w-xs">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      <Input
        placeholder={placeholder ?? t.teams.search}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-full border-transparent bg-foreground/6 px-9 shadow-none dark:bg-foreground/6"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
          aria-label={t.common.clearSearch}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
