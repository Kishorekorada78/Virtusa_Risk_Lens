import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { IS_MOCK_MODE } from '@/services/api'
import { useHomeStats, useSetCapacity, useMember, useMarkReviewed } from '@/services/api/hooks'
import { useSession } from '@/services/session'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { StatCard } from '@/components/common/StatCard'
import { MemberRow } from '@/components/common/MemberRow'
import { ReasonBars } from '@/components/common/ReasonBars'
import { NumberStepper } from '@/components/common/NumberStepper'
import { TierChip } from '@/components/common/TierChip'
import { Reveal } from '@/components/common/Reveal'
import { ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { Skeleton } from '@/components/ui/skeleton'
import { PipelineCard } from '@/components/home/PipelineCard'
import { EASE, inView } from '@/lib/motion'
import { cn } from '@/lib/utils'
import type { HomeStats, ModelComparisonSummary } from '@/types/domain'

function CapacityCard({
  capacity,
  showSample,
}: {
  capacity: { value: number; due: number; unit: string }
  showSample: boolean
}) {
  const setCapacity = useSetCapacity()
  const weeks = Math.max(1, Math.ceil(capacity.due / Math.max(1, capacity.value)))
  return (
    <div className="card-surface flex h-full flex-col justify-between p-6">
      <div>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-accent" aria-hidden />
          <h2 className="font-heading text-base font-semibold">Outreach capacity</h2>
        </div>
        <p className="mt-1 text-xs text-muted">
          Weekly visits one care manager can commit{showSample ? ' (sample)' : ''}
        </p>
      </div>
      <div className="mt-5 flex items-end justify-between gap-4">
        <NumberStepper
          value={capacity.value}
          onChange={(v) =>
            setCapacity.mutate(v, {
              onError: (err) => toast.error(getErrorMessage(err, 'Could not update capacity.')),
            })
          }
          label="Weekly outreach capacity"
        />
        <div aria-hidden className="hidden items-end gap-1.5 sm:flex">
          {['h-4', 'h-7', 'h-10', 'h-14'].map((h, i) => (
            <span key={i} className={`w-2 rounded-sm bg-primary/25 ${h}`} />
          ))}
        </div>
      </div>
      <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <span>
          At <strong className="tabular-nums text-foreground">{capacity.value} {capacity.unit}</strong>, the current
          high-tier list (<span className="tabular-nums">{capacity.due}</span> due) clears in about{' '}
          <strong className="tabular-nums text-primary-hover dark:text-primary">
            {weeks} week{weeks > 1 ? 's' : ''}
          </strong>
          .
        </span>
      </p>
    </div>
  )
}

function WorklistPreview({ data }: { data: HomeStats }) {
  return (
    <div className="card-panel flex h-full flex-col p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-accent" aria-hidden />
          <h2 className="font-heading text-base font-semibold">Worklist preview</h2>
        </div>
        <Link
          to="/worklist"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong dark:text-accent"
        >
          View worklist
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
        </Link>
      </div>
      <div className="mt-4 flex flex-col gap-2.5">
        {data.worklistPreview.length === 0 ? (
          <p className="py-6 text-sm text-muted">No scored members in the worklist yet.</p>
        ) : (
          data.worklistPreview.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              className="mx-0 rounded-control border border-border bg-surface-2/40 px-4 py-3 hover:border-accent/40 dark:bg-surface-2/40 dark:hover:border-accent/40 dark:hover:bg-surface-2"
            />
          ))
        )}
      </div>
    </div>
  )
}

function WhyThisMember({ focusMemberId, showSample }: { focusMemberId: string; showSample: boolean }) {
  const { data: member, isLoading, isError, error, refetch, isFetching } = useMember(focusMemberId || undefined)
  const markReviewed = useMarkReviewed()

  if (!focusMemberId) {
    return (
      <div className="card-surface flex h-full flex-col justify-between p-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-gold-soft text-gold-text dark:text-gold">
              <Star className="h-3.5 w-3.5" aria-hidden />
            </span>
            <h2 className="font-heading text-base font-semibold">Why this member</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            No scored members yet. Once a Data Engineer uploads a CSV extract, approves column mappings, and runs scoring, the highest-risk member appears here.
          </p>
        </div>
        <Link
          to="/worklist"
          className="group mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong dark:text-accent"
        >
          Open worklist
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
        </Link>
      </div>
    )
  }

  if (isLoading) return <Skeleton className="h-full min-h-56 rounded-card" />
  if (isError || !member) {
    return (
      <ErrorState
        title="Could not load focus member"
        error={error}
        onRetry={() => void refetch()}
        isRetrying={isFetching}
        className="h-full"
      />
    )
  }

  const topReason = member.reasons[0]

  return (
    <div className="card-surface flex h-full flex-col p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-gold-soft text-gold-text dark:text-gold">
            <Star className="h-3.5 w-3.5" aria-hidden />
          </span>
          <h2 className="font-heading text-base font-semibold">Why this member</h2>
        </div>
        <TierChip tier={member.tier} />
      </div>
      <p className="mt-1 text-xs text-muted">
        Highest score today: <strong className="text-foreground">{member.id}</strong>
      </p>
      {topReason && (
        <div className="mt-3 flex items-start gap-2.5 rounded-control border border-border bg-surface-2/50 p-3 text-xs leading-relaxed text-muted-strong dark:bg-surface-2/40 dark:text-muted">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          <span>{topReason.detail}</span>
        </div>
      )}
      <div className="mt-4">
        <ReasonBars reasons={member.reasons} max={3} compact />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
        <Link
          to={`/member/${member.id}`}
          className={cn(buttonVariants({ size: 'sm' }), 'flex-1')}
        >
          Assign outreach
        </Link>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="flex-1"
          status={markReviewed.isPending ? 'loading' : 'idle'}
          onClick={() =>
            markReviewed.mutate(member.id, {
              onSuccess: () => toast.success(`${member.id} marked reviewed${showSample ? ' (sample)' : ''}.`),
              onError: (err) => toast.error(getErrorMessage(err, 'Could not mark member reviewed.')),
            })
          }
        >
          {markReviewed.isPending ? '' : 'Mark reviewed'}
        </Button>
      </div>
      <Link
        to={`/member/${member.id}`}
        className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong dark:text-accent"
      >
        Open full reasons
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
      </Link>
    </div>
  )
}

function MiniComparisonCard({ comparison }: { comparison?: ModelComparisonSummary }) {
  const maxPct = comparison ? Math.max(comparison.modelPct, comparison.baselinePct, 1) : 1

  return (
    <div className="card-surface flex h-full flex-col p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-accent" aria-hidden />
          <h2 className="font-heading text-base font-semibold">Model vs baseline</h2>
        </div>
        <Link to="/evidence" className="text-xs font-semibold text-accent-strong dark:text-accent">
          Details
        </Link>
      </div>
      {!comparison ? (
        <p className="mt-4 text-sm text-muted">
          No pilot comparison metrics returned by the API yet.
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted">{comparison.caption}</p>
          <div
            className="mt-5 flex items-end gap-6"
            role="img"
            aria-label={`Model ${comparison.modelPct} percent, baseline ${comparison.baselinePct} percent`}
          >
            {[
              { label: 'Model', value: comparison.modelPct, cls: 'bg-accent' },
              { label: 'Baseline', value: comparison.baselinePct, cls: 'bg-muted/45' },
            ].map((bar, i) => (
              <div key={bar.label} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-sm font-bold tabular-nums text-foreground">{bar.value}%</span>
                <div className="flex h-28 w-full items-end rounded-control bg-surface-2">
                  <motion.div
                    className={`w-full origin-bottom rounded-control ${bar.cls}`}
                    initial={{ scaleY: 0 }}
                    whileInView={{ scaleY: bar.value / maxPct }}
                    viewport={inView}
                    transition={{ duration: 0.7, ease: [...EASE], delay: i * 0.15 }}
                    style={{ height: `${Math.max(8, (bar.value / maxPct) * 100)}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-muted">{bar.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function ApprovalsTimeline({ data, showSample }: { data: HomeStats; showSample: boolean }) {
  const items = data.approvals ?? []
  return (
    <div className="card-surface flex h-full flex-col p-6">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden />
        <h2 className="font-heading text-base font-semibold">Approvals</h2>
      </div>
      <p className="mt-1 text-xs text-muted">
        Latest approved mappings{showSample ? ' (sample)' : ''}
      </p>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No field approvals recorded yet.</p>
      ) : (
        <ol className="mt-4 flex flex-col gap-3 border-l border-border pl-4">
          {items.map((a) => (
            <li key={a.id} className="relative">
              <span aria-hidden className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary" />
              <p className="truncate text-sm font-semibold text-foreground">{a.label}</p>
              <p className="text-xs text-muted">{a.actor} · {a.at}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function HomePage() {
  const { user } = useSession()
  const { data, isLoading, isError, error, refetch, isFetching } = useHomeStats()

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-48 rounded-card lg:col-span-8" />
          <Skeleton className="h-48 rounded-card lg:col-span-4" />
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-card lg:col-span-3" />
          ))}
          <Skeleton className="h-80 rounded-card lg:col-span-8" />
          <Skeleton className="h-80 rounded-card lg:col-span-4" />
        </div>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load workspace overview"
        error={error}
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />
    )
  }

  const showSample = IS_MOCK_MODE || data.dataSource === 'sample' || data.modelProvenance?.dataSource === 'sample'

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
            Good day, <span className="text-accent-strong dark:text-accent">{user?.name ?? 'care team'}</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            {showSample
              ? 'Sample data, not real results. Showing a demo state of the pilot workspace.'
              : `Prioritised outreach queue and model provenance${user?.org ? ` for ${user.org}` : ' for your care team'}.`}
          </p>
        </div>
        {data.modelProvenance && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{data.modelProvenance.modelVersion}</Badge>
            <Badge variant="soft">Horizon: {data.modelProvenance.predictionHorizon}</Badge>
          </div>
        )}
      </header>

      <div className="grid gap-4 lg:grid-cols-12">
        <Reveal className="lg:col-span-8">
          <PipelineCard />
        </Reveal>
        <Reveal index={1} className="lg:col-span-4">
          <CapacityCard capacity={data.capacity} showSample={showSample} />
        </Reveal>

        {data.stats.map((stat, i) => (
          <Reveal key={stat.id} index={i + 1} className="lg:col-span-3">
            <StatCard stat={stat} className="h-full" />
          </Reveal>
        ))}

        <Reveal className="lg:col-span-8">
          <WorklistPreview data={data} />
        </Reveal>
        <Reveal index={1} className="lg:col-span-4">
          <WhyThisMember focusMemberId={data.focusMemberId} showSample={showSample} />
        </Reveal>

        <Reveal className="lg:col-span-7">
          <MiniComparisonCard comparison={data.modelComparison} />
        </Reveal>
        <Reveal index={1} className="lg:col-span-5">
          <ApprovalsTimeline data={data} showSample={showSample} />
        </Reveal>
      </div>
    </div>
  )
}
