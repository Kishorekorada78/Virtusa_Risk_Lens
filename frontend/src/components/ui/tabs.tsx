import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef, type ElementRef } from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { motion } from 'framer-motion'
import { EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

const ActiveValueContext = createContext<string | undefined>(undefined)

/**
 * Animated tabs with a sliding highlight pill. Use as a controlled component
 * (`value` + `onValueChange`) and give each TabsTrigger the same `indicatorId`
 * as its siblings; the shared layoutId makes the pill glide between items.
 */
const Tabs = forwardRef<
  ElementRef<typeof TabsPrimitive.Root>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Root>
>(({ value, defaultValue, className, ...props }, ref) => (
  <ActiveValueContext.Provider value={value ?? defaultValue}>
    <TabsPrimitive.Root ref={ref} value={value} defaultValue={defaultValue} className={className} {...props} />
  </ActiveValueContext.Provider>
))
Tabs.displayName = 'Tabs'

const TabsList = forwardRef<
  ElementRef<typeof TabsPrimitive.List>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1 rounded-control border border-border bg-surface-2 p-1',
      className,
    )}
    {...props}
  />
))
TabsList.displayName = 'TabsList'

const TabsTrigger = forwardRef<
  ElementRef<typeof TabsPrimitive.Trigger>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & { indicatorId: string }
>(({ className, indicatorId, value, children, ...props }, ref) => {
  const active = useContext(ActiveValueContext)
  const isActive = active === value
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      value={value}
      className={cn(
        'relative z-10 inline-flex h-10 items-center justify-center gap-2 rounded-control px-4 text-sm font-semibold text-muted-strong transition-colors hover:text-foreground data-[state=active]:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:text-muted dark:hover:text-foreground',
        className,
      )}
      {...props}
    >
      {isActive && (
        <motion.span
          aria-hidden
          layoutId={`tabs-pill-${indicatorId}`}
          className="pointer-events-none absolute inset-0 rounded-control border border-border bg-surface"
          transition={{ duration: 0.22, ease: EASE }}
        />
      )}
      <span className="relative">{children}</span>
    </TabsPrimitive.Trigger>
  )
})
TabsTrigger.displayName = 'TabsTrigger'

const TabsContent = forwardRef<
  ElementRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('mt-4 focus-visible:outline-none', className)}
    {...props}
  />
))
TabsContent.displayName = 'TabsContent'

export { Tabs, TabsList, TabsTrigger, TabsContent }
