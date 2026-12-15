import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/** Skeleton block with transform shimmer; static under reduced motion (see index.css). */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn('shimmer rounded-control bg-surface-2', className)}
      {...props}
    />
  )
}
