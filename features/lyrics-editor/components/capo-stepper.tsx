"use client"

import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLocale } from "@/features/settings"

interface CapoStepperProps {
  capo: {
    value: number
    increase: () => void
    decrease: () => void
    isAtMin: () => boolean
    isAtMax: () => boolean
  }
  /** Key of the chord shapes on screen; empty when the song has no key */
  shapeKey: string
}

export function CapoStepper({ capo, shapeKey }: CapoStepperProps) {
  const { t } = useLocale()

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="h-10 w-10"
        onClick={capo.decrease}
        disabled={capo.isAtMin()}
        aria-label={`${t.songs.capo} −1`}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span className="flex min-w-14 flex-col items-center leading-tight tabular-nums">
        <span className="text-sm font-semibold">
          {t.songs.capo} {capo.value}
        </span>
        {shapeKey && <span className="text-xs font-medium text-(--chord)">{shapeKey}</span>}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-10 w-10"
        onClick={capo.increase}
        disabled={capo.isAtMax()}
        aria-label={`${t.songs.capo} +1`}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </>
  )
}
