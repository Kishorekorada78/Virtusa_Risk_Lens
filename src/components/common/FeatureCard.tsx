import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Feature card: icon in an accent-soft rounded tile, title, short text. Used on the Gateway page.
 */
export function FeatureCard({
  icon: Icon,
  title,
  text,
  className,
}: {
  icon: LucideIcon
  title: string
  text: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-card border border-border bg-surface p-6 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-accent/40 hover:shadow-card-hover dark:shadow-none dark:hover:border-accent/40',
        className,
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-control bg-accent-soft text-accent-strong dark:text-accent">
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <h3 className="mt-4 font-heading text-base font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
    </div>
  )
}
