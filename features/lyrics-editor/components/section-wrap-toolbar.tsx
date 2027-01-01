"use client"

import { SECTION_TYPES } from "../utils/section-wrap"
import type { SectionType } from "../utils/section-wrap"
import { cn } from "@/lib/utils"
import { useTranslation } from "@/hooks/use-translation"

interface SectionWrapToolbarProps {
  onWrap: (type: SectionType) => void
  className?: string
}

export function SectionWrapToolbar({ onWrap, className }: SectionWrapToolbarProps) {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        // One line that scrolls, so its height never changes
        "flex items-center gap-1.5 overflow-x-auto px-3 py-2 border-b bg-muted/30",
        className
      )}
    >
      <span className="text-xs text-muted-foreground shrink-0 mr-0.5">{t.songs.lyrics.wrapAs}</span>
      {SECTION_TYPES.map((type) => (
        <button
          key={type.key}
          type="button"
          className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border bg-background px-2 py-0.5 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
          onMouseDown={(e) => {
            // Keep the editor focused, so the caret and the selection stay put
            e.preventDefault()
          }}
          onClick={() => onWrap(type)}
        >
          {type.label}
        </button>
      ))}
    </div>
  )
}
