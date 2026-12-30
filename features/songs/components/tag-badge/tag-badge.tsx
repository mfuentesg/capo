import { useTranslation } from "@/hooks/use-translation"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import type { SongTag } from "@/features/songs/types"

interface TagBadgeProps {
  tag: SongTag
  onRemove?: () => void
  className?: string
}

export function TagBadge({ tag, onRemove, className }: TagBadgeProps) {
  const { t } = useTranslation()
  const color = tag.color ?? "#6b7280"

  return (
    <Badge
      className={cn("text-xs text-foreground select-none", onRemove && "pr-1", className)}
      style={{
        background: `color-mix(in oklch, ${color} 18%, transparent)`,
        borderColor: `color-mix(in oklch, ${color} 30%, transparent)`
      }}
    >
      {/* Color only marks the tag: as text it is unreadable on a tint of itself */}
      <span
        className="mr-1 h-2 w-2 shrink-0 rounded-full"
        style={{ background: color }}
        aria-hidden
      />
      {tag.name}
      {onRemove && (
        <button
          onClick={onRemove}
          className="ml-0.5 rounded-full p-0.5 opacity-60 hover:opacity-100"
          aria-label={t.songs.removeTag.replace("{name}", tag.name)}
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </Badge>
  )
}
