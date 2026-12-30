"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { splitSections } from "@/features/lyrics-editor/sections"
import { useTranslation } from "@/hooks/use-translation"

interface SongSectionsDialogProps {
  lyrics: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The parts other apps receive for this song, so its lyrics can be fixed where they live. */
export function SongSectionsDialog({ lyrics, open, onOpenChange }: SongSectionsDialogProps) {
  const { t } = useTranslation()
  const s = t.songs.sections
  const { sections, order } = splitSections(lyrics)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto wrap-anywhere">
        <DialogHeader>
          <DialogTitle>{s.title}</DialogTitle>
          <DialogDescription className={sections.length ? undefined : "text-foreground"}>
            {sections.length ? `${s.order}: ${order.join(" · ")}` : s.empty}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-4">
          {sections.map((section) => (
            <li key={section.name} className="space-y-1">
              <h3 className="text-sm font-semibold">{section.name}</h3>
              <p className="whitespace-pre-line text-sm text-muted-foreground">
                {section.lyrics || s.instrumental}
              </p>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
