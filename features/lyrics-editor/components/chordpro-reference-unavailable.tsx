"use client"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useLocale } from "@/features/settings"

/** Stands in when the reference's code is gone, which a new deployment causes in open tabs. */
export function ChordProReferenceUnavailable({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useLocale()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-sm font-semibold">
            {t.songs.lyrics.chordproReference}
          </SheetTitle>
        </SheetHeader>
        <div className="space-y-4 px-4">
          <p className="text-sm text-muted-foreground">{t.songs.lyrics.reference.loadFailed}</p>
          <Button onClick={() => window.location.reload()}>
            {t.songs.lyrics.reference.reload}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
