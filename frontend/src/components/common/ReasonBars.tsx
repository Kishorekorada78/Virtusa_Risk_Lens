import { motion } from 'framer-motion'
import { Clock } from 'lucide-react'
import { EASE, inView } from '@/lib/motion'
import type { Reason } from '@/types/domain'
import { cn } from '@/lib/utils'
import { clinicalReasonLabel } from '@/lib/clinicalLanguage'

/**
 * Reasons as animated bars labelled "raises" or "lowers".
 * Raises = accent fill; lowers = neutral fill.
 */
export function ReasonBars({
  reasons,
  max = 6,
  compact = false,
}: {
  reasons: Reason[]
  max?: number
  compact?: boolean
}) {
  const sorted = [...reasons].sort((a, b) => b.weight - a.weight).slice(0, max)
  const maxWeight = Math.max(...sorted.map((r) => r.weight), 0.01)

  return (
    <ul className="flex flex-col gap-3">
      {sorted.map((reason, i) => (
        <li
          key={reason.id}
          className={cn(
            'flex flex-col gap-1.5',
            compact && 'rounded-control border border-border bg-surface-2/50 p-3 dark:bg-surface-2/40',
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <span className={cn('flex items-center gap-2 font-medium text-foreground', compact ? 'text-xs' : 'text-sm')}>
              {compact && <Clock className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />}
              {clinicalReasonLabel(reason.label)}
            </span>
            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                reason.direction === 'raises'
                  ? 'border border-primary/25 bg-mint text-primary-dark dark:border-primary/35 dark:bg-mint dark:text-primary'
                  : 'bg-surface-2 text-muted-strong dark:text-muted',
              )}
            >
              {reason.direction === 'raises' ? 'Increases score' : 'Decreases score'}
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
            role="img"
            aria-label={`${reason.direction === 'raises' ? 'Increases' : 'Decreases'} the score: ${clinicalReasonLabel(reason.label)}, contribution ${reason.weight.toFixed(2)}`}
          >
            <motion.div
              className={cn(
                'h-full origin-left rounded-full',
                reason.direction === 'raises' ? 'bg-primary' : 'bg-muted/50',
              )}
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: reason.weight / maxWeight }}
              viewport={inView}
              transition={{ duration: 0.55, ease: EASE, delay: i * 0.06 }}
            />
          </div>
          {!compact && <p className="text-xs text-muted">{clinicalReasonLabel(reason.detail)}</p>}
        </li>
      ))}
    </ul>
  )
}
