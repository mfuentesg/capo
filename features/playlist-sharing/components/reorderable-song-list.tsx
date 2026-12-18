"use client"

import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd"
import { GripVertical, Rabbit, Turtle, Zap } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { TagBadge } from "@/features/songs/lite"
import type { Song } from "@/features/songs/lite"

interface ReorderableSongListProps {
  playlistId: string
  songs: Song[]
  onDragEnd: (result: DropResult) => void
  onOpenSong: (index: number) => void
}

/**
 * Drag-and-drop song list. Kept in its own module so the dnd library is only
 * downloaded for viewers who can actually reorder (signed in, or guest editing
 * enabled); anonymous read-only visitors get the plain list instead.
 */
export default function ReorderableSongList({
  playlistId,
  songs,
  onDragEnd,
  onOpenSong
}: ReorderableSongListProps) {
  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId={playlistId}>
        {(provided, snapshot) => (
          <div
            {...provided.droppableProps}
            ref={provided.innerRef}
            className={`divide-y overflow-hidden rounded-xl border bg-card ${snapshot.isDraggingOver ? "bg-accent/20" : ""}`}
          >
            {songs.map((song, index) => (
              <Draggable key={song.id} draggableId={song.id} index={index}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    className={`group flex w-full items-center gap-3 px-4 py-4 text-left transition-colors touch-manipulation cursor-grab active:cursor-grabbing ${snapshot.isDragging ? "bg-card opacity-90 shadow-md" : "hover:bg-muted/50"}`}
                    onClick={() => onOpenSong(index)}
                  >
                    <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="w-5 shrink-0 text-center text-xs tabular-nums text-muted-foreground">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-medium">{song.title}</p>
                      {song.artist && (
                        <p className="truncate text-sm text-muted-foreground">{song.artist}</p>
                      )}
                      {song.tags && song.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {song.tags.map((tag) => (
                            <TagBadge key={tag.id} tag={tag} />
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {song.key && (
                        <Badge
                          variant="outline"
                          className="h-6 min-w-[24px] px-2 text-xs font-medium"
                        >
                          {song.key}
                        </Badge>
                      )}
                      {song.bpm > 0 && (
                        <Badge
                          variant="outline"
                          className="hidden h-6 items-center gap-0.5 px-2 text-xs font-normal sm:flex"
                        >
                          {song.bpm < 90 ? (
                            <Turtle className="h-3 w-3" />
                          ) : song.bpm <= 120 ? (
                            <Rabbit className="h-3 w-3" />
                          ) : (
                            <Zap className="h-3 w-3" />
                          )}
                          {song.bpm}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  )
}
