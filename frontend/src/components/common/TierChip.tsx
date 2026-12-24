import type { Tier } from '@/types/domain'
import { cn } from '@/lib/utils'
import { riskStyle } from '@/lib/riskStyle'

export function TierChip({ tier, score, className }: { tier: Tier; score: number; className?: string }) {
  const style = riskStyle(tier, score)
  return (
    <span
      className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', style.badge, className)}
      title={score === 0 ? 'Rounded sample score of 0. Actual risk may still exist.' : undefined}
    >
      {style.label}
    </span>
  )
}
