import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Logo lockup: rounded emerald shield-check mark + wordmark. */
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
      <span className="flex h-9 w-9 items-center justify-center rounded-control bg-primary text-white dark:bg-primary dark:text-navy">
        <ShieldCheck className="h-5 w-5" aria-hidden />
      </span>
      {!markOnly && (
        <span className="font-heading text-lg font-bold tracking-tight text-foreground">
          RiskLens
        </span>
      )}
    </Link>
  )
}
