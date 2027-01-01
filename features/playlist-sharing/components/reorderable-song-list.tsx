"use client"

import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd"
import { GripVertical } from "lucide-react"
import { useLocale } from "@/features/settings"
import type { Song } from "@/features/songs/lite"
import { cn } from "@/lib/utils"
import { SharedSongRow, SHARED_SONG_ROW_SURFACE } from "./shared-song-row"

interface ReorderableSongListProps {
  playlistId: string
  songs: Song[]
  lastOpenedSongId: string | null
  settingsBySong: Map<string, { transpose: number; capo: number }>
  onDragEnd: (result: DropResult) => void
  onOpenSong: (index: number) => void
}

/**
 * Drag-and-drop song list. Kept in its own module so the dnd library is only
 * downloaded for viewers who can actually reorder (signed in, or guest editing
 * enabled); anonymous read-only visitors get the plain list instead.
 *
 * Only the grip drags: the order is everyone's, and a press held on a title is usually a tap.
 */
export default function ReorderableSongList({
  playlistId,
  songs,
  lastOpenedSongId,
  settingsBySong,
  onDragEnd,
  onOpenSong
}: ReorderableSongListProps) {
  const { t } = useLocale()

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId={playlistId}>
        {(provided, snapshot) => (
          <ol
            {...provided.droppableProps}
            ref={provided.innerRef}
            className={cn(
              "divide-y overflow-hidden rounded-xl border bg-card",
              snapshot.isDraggingOver && "bg-accent/20"
            )}
          >
            {songs.map((song, index) => (
              <Draggable key={song.id} draggableId={song.id} index={index}>
                {(provided, snapshot) => (
                  <li
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    className={cn(
                      "flex items-stretch",
                      SHARED_SONG_ROW_SURFACE,
                      snapshot.isDragging && "opacity-90 shadow-md"
                    )}
                  >
                    <SharedSongRow
                      song={song}
                      position={index + 1}
                      settings={settingsBySong.get(song.id)}
                      isLastOpened={song.id === lastOpenedSongId}
                      onOpen={() => onOpenSong(index)}
                      className="pr-1"
                    />
                    <div
                      {...provided.dragHandleProps}
                      aria-label={t.playlistShare.moveSong.replace("{title}", song.title)}
                      className="flex w-11 shrink-0 cursor-grab touch-manipulation items-center justify-center text-muted-foreground active:cursor-grabbing"
                    >
                      <GripVertical className="h-4 w-4" />
                    </div>
                  </li>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </ol>
        )}
      </Droppable>
    </DragDropContext>
  )
}
