import {
  Activity,
  ArrowUp,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { CountUp } from '@/components/common/CountUp'
import { Sparkline } from '@/components/common/Sparkline'
import { SpotlightCard } from '@/components/common/SpotlightCard'
import type { StatCardData } from '@/types/domain'

import { cn } from '@/lib/utils'

const STAT_ICONS: Record<string, LucideIcon> = {
  'st-scored': Users,
  'st-members': Users,
  'st-high': Calendar,
  'st-reviewed': ClipboardCheck,
  'st-outreach': CalendarCheck,
  'st-due': CheckCircle2,
  'ev-auc': TrendingUp,
  'ev-pr': Activity,
  'ev-brier': CheckCircle2,
  'ev-gap': Users,
  'ev-caught': CheckCircle2,
  'ev-cal': Activity,
  'ev-n': Users,
}

const GOLD_STATS = new Set(['st-high', 'ev-auc'])

/** Stat card: icon + label, large count-up number + area sparkline, trend caption. */
export function StatCard({ stat, className }: { stat: StatCardData; className?: string }) {
  const Icon = STAT_ICONS[stat.id] ?? Activity
  const isGold = GOLD_STATS.has(stat.id)

  return (
    <SpotlightCard className={className} aria-label={`${stat.label}: ${stat.value}`}>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm',
            isGold
              ? 'bg-gold-soft text-gold-text dark:text-gold'
              : 'bg-accent-soft text-accent-strong dark:text-accent',
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
        <p className="text-[13px] font-medium leading-snug text-muted">{stat.label}</p>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="font-heading text-3xl font-bold tracking-tight tabular-nums">
          <CountUp value={stat.value} decimals={stat.decimals ?? 0} />
        </p>
        <Sparkline data={stat.spark} className="shrink-0" />
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs font-medium text-muted">
        <ArrowUp className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <span>{stat.trendCaption}</span>
      </p>
    </SpotlightCard>
  )
}
