'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'

import { cn } from '@/lib/utils'

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  )
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        'bg-muted text-muted-foreground inline-flex h-9 pointer-coarse:min-h-11 w-fit items-center justify-center rounded-lg p-[3px]',
        className,
      )}
      {...props}
    />
  )
}

/**
 * Radix gives the focus of a click with `focus()`, which counts as one of the keyboard and draws the ring around the tab (ADR 0078). So a tab
 * remembers that it was clicked until a key is pressed or the focus leaves it, and its ring is drawn `by-key` only. To ask the browser for
 * no ring (`focusVisible: false`) was not enough: Firefox then draws none for the arrows either (ADR 0085).
 */
const ofClick = {
  onMouseDown: ({ currentTarget }: React.MouseEvent<HTMLElement>) => void (currentTarget.dataset.clicked = ''),
  onKeyDown: ({ currentTarget }: React.KeyboardEvent<HTMLElement>) => void delete currentTarget.dataset.clicked,
  onBlur: ({ currentTarget }: React.FocusEvent<HTMLElement>) => void delete currentTarget.dataset.clicked,
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      {...ofClick}
      data-slot="tabs-trigger"
      className={cn(
        "data-[state=active]:bg-background dark:data-[state=active]:text-foreground data-clicked:outline-none by-key:border-ring by-key:ring-ring/50 by-key:outline-ring dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 text-foreground dark:text-muted-foreground inline-flex h-[calc(100%-1px)] pointer-coarse:min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] by-key:ring-[3px] by-key:outline-1 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:shadow-sm [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('focus-visible:ring-ring/50 flex-1 rounded-md outline-none focus-visible:ring-[3px]', className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
