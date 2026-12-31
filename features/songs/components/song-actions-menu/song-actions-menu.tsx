"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import {
  MoreVertical,
  Pencil,
  FileEdit,
  ArrowRightFromLine,
  Trash2,
  ListOrdered
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog"
import { useTranslation } from "@/hooks/use-translation"
import { useTeams } from "@/features/teams/lite"
import { useDeleteSong } from "@/features/songs"
import { SongEditDialog } from "../song-edit-dialog"
import { TransferToTeamDialog } from "../transfer-to-team-dialog"
import type { Song } from "@/features/songs/types"

const SongSectionsDialog = dynamic(() =>
  import("./song-sections-dialog").then((m) => m.SongSectionsDialog)
)

interface SongActionsMenuProps {
  song: Song
  onUpdate: (songId: string, updates: Partial<Song>) => void
  onDelete: (songId: string) => void
  onTransferSuccess: () => void
  /** Off where the details are edited in place */
  showEditDetails?: boolean
}

export function SongActionsMenu({
  song,
  onUpdate,
  onDelete,
  onTransferSuccess,
  showEditDetails = true
}: SongActionsMenuProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const { data: teams = [] } = useTeams()
  const deleteSongMutation = useDeleteSong()
  const canTransfer = song.ownership?.type === "personal" && teams.length > 0

  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isSectionsOpen, setIsSectionsOpen] = useState(false)
  const [isTransferOpen, setIsTransferOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const handleConfirmDelete = () => {
    deleteSongMutation.mutate(song.id, {
      onSuccess: () => onDelete(song.id)
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={t.common.more}>
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {showEditDetails && (
            <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              {t.songs.editDetails}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => router.push(`/dashboard/songs/${song.id}?edit=true`)}>
            <FileEdit className="mr-2 h-4 w-4" />
            {t.songs.editLyrics}
          </DropdownMenuItem>
          {song.lyrics && (
            <DropdownMenuItem onClick={() => setIsSectionsOpen(true)}>
              <ListOrdered className="mr-2 h-4 w-4" />
              {t.songs.sections.action}
            </DropdownMenuItem>
          )}
          {canTransfer && (
            <DropdownMenuItem onClick={() => setIsTransferOpen(true)}>
              <ArrowRightFromLine className="mr-2 h-4 w-4" />
              {t.songs.transferToTeam}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => setIsDeleteOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {t.songs.deleteSong}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SongEditDialog
        song={song}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onUpdate={onUpdate}
      />

      {isSectionsOpen && (
        <SongSectionsDialog lyrics={song.lyrics ?? ""} open onOpenChange={setIsSectionsOpen} />
      )}

      {canTransfer && (
        <TransferToTeamDialog
          song={song}
          open={isTransferOpen}
          onOpenChange={setIsTransferOpen}
          onSuccess={onTransferSuccess}
        />
      )}

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.songs.deleteSongConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.songs.deleteSongConfirmDescription.replace("{title}", song.title)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete}>
              {t.songs.deleteSong}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
