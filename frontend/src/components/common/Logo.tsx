import { Link } from 'react-router-dom'
import { HeartPulse } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Logo lockup: circular emerald medical pulse mark + wordmark. */
export function Logo({
  to = '/',
  className,
  markOnly = false,
}: {
  to?: string
  className?: string
  markOnly?: boolean
}) {
  return (
    <Link
      to={to}
      className={cn('inline-flex items-center gap-2.5 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40', className)}
      aria-label="RiskLens home"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/35 bg-primary text-white shadow-[inset_0_1px_0_hsl(0_0%_100%/0.35),0_4px_12px_hsl(160_80%_20%/0.22)] dark:bg-primary dark:text-navy">
        <HeartPulse className="h-5 w-5" strokeWidth={2.2} aria-hidden />
      </span>
      {!markOnly && (
        <span className="font-heading text-lg font-bold tracking-tight text-foreground">
          RiskLens
        </span>
      )}
    </Link>
  )
}
