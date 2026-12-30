"use client"

import { Minus, Pause, Play, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/hooks/use-translation"

interface AutoScrollControlsProps {
  isScrolling: boolean
  onToggle: () => void
  speed: number
  onIncrease: () => void
  onDecrease: () => void
  isAtMin: boolean
  isAtMax: boolean
}

export function AutoScrollControls({
  isScrolling,
  onToggle,
  speed,
  onIncrease,
  onDecrease,
  isAtMin,
  isAtMax
}: AutoScrollControlsProps) {
  const { t } = useTranslation()

  const playButton = (
    <Button
      variant={isScrolling ? "secondary" : "ghost"}
      size="icon"
      className="h-10 w-10"
      onClick={onToggle}
      aria-label={isScrolling ? t.songs.lyrics.autoScroll.stop : t.songs.lyrics.autoScroll.start}
    >
      {isScrolling ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
    </Button>
  )

  // Speed only matters while the page is moving
  if (!isScrolling) return playButton

  return (
    <div className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="h-10 w-10"
        onClick={onDecrease}
        disabled={isAtMin}
        aria-label={t.songs.lyrics.autoScroll.decreaseSpeed}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span
        className="w-10 text-center text-xs tabular-nums text-muted-foreground"
        title={t.songs.lyrics.autoScroll.speed}
      >
        {(speed / 30).toFixed(1)}×
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-10 w-10"
        onClick={onIncrease}
        disabled={isAtMax}
        aria-label={t.songs.lyrics.autoScroll.increaseSpeed}
      >
        <Plus className="h-4 w-4" />
      </Button>
      {playButton}
    </div>
  )
}
