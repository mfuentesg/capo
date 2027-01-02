"use client"

// shadcn/ui Command (https://ui.shadcn.com/docs/components/base/command) on this app's Dialog.
import * as React from "react"
import { Command as CommandPrimitive } from "cmdk"
import { Search } from "lucide-react"

import * as DialogPrimitive from "@radix-ui/react-dialog"
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
        className
      )}
      {...props}
    />
  )
}

function CommandDialog({
  title,
  className,
  commandProps,
  children,
  ...props
}: React.ComponentProps<typeof Dialog> & {
  title: string
  className?: string
  commandProps?: React.ComponentProps<typeof CommandPrimitive>
}) {
  return (
    <Dialog {...props}>
      <DialogPortal>
        <DialogOverlay className="bg-black/60" />
        {/* Radix's own Content: DialogContent always draws a close button over the corner */}
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-popover pt-[env(safe-area-inset-top)] text-popover-foreground outline-hidden duration-150",
            "sm:inset-x-0 sm:bottom-auto sm:top-[12vh] sm:mx-auto sm:h-[min(29rem,76vh)] sm:w-full sm:max-w-xl sm:rounded-2xl sm:border sm:pt-0 sm:shadow-2xl",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 sm:data-[state=open]:zoom-in-95 motion-reduce:animate-none",
            "data-[state=closed]:pointer-events-none",
            className
          )}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <Command
            label={title}
            {...commandProps}
            className={cn("rounded-none", commandProps?.className)}
          >
            {children}
          </Command>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}

function CommandInput({
  className,
  children,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b pl-4 pr-1.5 sm:pr-4">
      {/* As wide as the rows' leading tile, so the text lines up with the titles */}
      <span className="grid w-10 shrink-0 place-items-center text-muted-foreground">
        <Search className="size-5" />
      </span>
      <CommandPrimitive.Input
        className={cn(
          // 16px, or iOS zooms in when the field takes focus
          "h-full min-w-0 flex-1 bg-transparent text-base outline-hidden placeholder:text-muted-foreground",
          className
        )}
        {...props}
      />
      {children}
    </div>
  )
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn(
        "max-h-[300px] scroll-py-2 overflow-y-auto overflow-x-hidden overscroll-contain",
        className
      )}
      {...props}
    />
  )
}

function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className="py-6 text-center text-sm" {...props} />
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      className={cn(
        "overflow-hidden p-2 text-foreground [&_[cmdk-group-items]]:space-y-0.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        "group relative flex min-h-14 cursor-pointer touch-manipulation select-none items-center gap-3 rounded-lg px-2 py-2 text-sm outline-hidden data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem
}
