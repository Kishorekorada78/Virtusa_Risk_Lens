import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * Standard card surface: lifts gently on hover with a crisp border tint and
 * restrained card elevation (flat without glow in dark mode).
 */
export function SpotlightCard({
  className,
  children,
  spotlight: _spotlight = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & { spotlight?: boolean }) {
  return (
    <div
      className={cn(
        'workspace-surface group/card relative overflow-hidden rounded-card border border-border bg-surface p-6 shadow-card transition-[transform,border-color,box-shadow] duration-200',
        'hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card-hover',
        'dark:shadow-none dark:hover:border-accent/40',
        className,
      )}
      {...props}
    >
      <div className="relative">{children}</div>
    </div>
  )
}
