import type { ReactNode } from 'react'
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function getErrorMessage(error: unknown, fallback = 'Unable to load this data right now.'): string {
  if (error instanceof Error && error.message.trim()) return error.message
  return fallback
}

export function ErrorState({
  title = 'Unable to load data',
  error,
  onRetry,
  isRetrying = false,
  className,
}: {
  title?: string
  error?: unknown
  onRetry?: () => void
  isRetrying?: boolean
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start justify-between gap-4 rounded-card border border-danger/30 bg-surface p-6 shadow-card sm:flex-row sm:items-center dark:shadow-none',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
          <AlertCircle className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground">{title}</h2>
          <p className="mt-1 text-sm text-muted">{getErrorMessage(error)}</p>
        </div>
      </div>
      {onRetry && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry} disabled={isRetrying}>
          <RefreshCw className={cn('h-4 w-4', isRetrying && 'animate-spin')} aria-hidden />
          {isRetrying ? 'Retrying…' : 'Retry'}
        </Button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-card border border-border bg-surface p-8 text-center shadow-card dark:shadow-none',
        className,
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted">
        <Inbox className="h-5 w-5" aria-hidden />
      </span>
      <h2 className="font-heading text-base font-semibold text-foreground">{title}</h2>
      {description && <p className="max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
