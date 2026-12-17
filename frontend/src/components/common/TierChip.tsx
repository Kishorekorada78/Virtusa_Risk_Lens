import type { Tier } from '@/types/domain'
import { cn } from '@/lib/utils'

const LABELS: Record<Tier, string> = { high: 'High score', medium: 'Middle score', lower: 'Lower score' }
const CLASSES: Record<Tier, string> = {
  high: 'bg-accent text-on-accent',
  medium:
    'border border-gold/30 bg-gold-soft text-gold-text dark:border-gold/30 dark:bg-gold-soft dark:text-gold',
  lower: 'border border-border bg-surface-2 text-muted-strong dark:text-muted',
}

/** Risk-tier chip. High = filled accent, Medium = soft accent, Lower = neutral. Text label always present. */
export function TierChip({ tier, className }: { tier: Tier; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        CLASSES[tier],
        className,
      )}
    >
      {LABELS[tier]}
    </span>
  )
}
