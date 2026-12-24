import { riskStyle } from '@/lib/riskStyle'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { TierChip } from '@/components/common/TierChip'
import { ScoreBar } from '@/components/common/ScoreBar'
import { EmptyState, ErrorState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useWorklist } from '@/services/api/hooks'
import { formatDate, initialsOf } from '@/lib/format'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { clinicalReasonLabel } from '@/lib/clinicalLanguage'

/** "Member reasons" index: every member with their top reasons, linking to /member/:id. */
export function MembersPage() {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, isFetching, isError, error, refetch } = useWorklist({ q, sort: 'score', page, pageSize: 24 })

  return (
    <PageTransition>
      <PageHeader
        title="Score reasons"
        description="See the main health details behind each sample score. Open a record for the full explanation."
        dataSource={data?.items[0]?.dataSource}
      />

      <div className="mb-4 max-w-sm">
        <Label htmlFor="member-search" className="sr-only">
          Search record code or condition
        </Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            id="member-search"
            placeholder="Search record code or condition…"
            className="pl-9"
            value={q}
            onChange={(e) => { setPage(1); setQ(e.target.value) }}
          />
        </div>
      </div>

      {isError ? (
        <ErrorState
          title="Could not load members"
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="No matching members"
          description={q ? `No members match “${q}”.` : 'No scored members are available yet.'}
          action={
            q ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => setQ('')}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {isFetching && !data
            ? [...Array(6)].map((_, i) => <Skeleton key={i} className="h-44 rounded-card" />)
            : data?.items.map((m) => (
                <Link
                  key={m.id}
                  to={`/member/${m.id}`}
                  className="workspace-surface group rounded-card border border-border bg-surface p-5 shadow-card transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card-hover dark:shadow-none dark:hover:border-accent/40"
                >
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback>{initialsOf(m.id)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-foreground">{m.id}</span>
                        <TierChip tier={m.tier} score={m.riskScore} />
                      </div>
                      <p className="text-xs text-muted">
                        {m.reportedConditions} · {m.ageBand} · checked {formatDate(m.lastReviewedAt)}
                      </p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <ScoreBar tier={m.tier} score={m.riskScore} className="flex-1" />
                    <span className={`text-sm font-bold tabular-nums ${riskStyle(m.tier, m.riskScore).ink}`}>{m.riskScore}</span>
                  </div>
                  <ul className="mt-3 flex flex-col gap-1.5">
                    {m.reasons.slice(0, 2).map((r) => (
                      <li key={r.id} className="flex items-center gap-2 text-xs">
                        <span
                          className={
                            r.direction === 'raises'
                              ? 'rounded-full border border-primary/25 bg-mint px-2.5 py-0.5 font-semibold text-primary-dark dark:border-primary/35 dark:bg-mint dark:text-primary'
                              : 'rounded-full bg-surface-2 px-2.5 py-0.5 font-semibold text-muted-strong dark:text-muted'
                          }
                        >
                          {r.direction === 'raises' ? 'Increases score' : 'Decreases score'}
                        </span>
                        <span className="truncate text-muted">{clinicalReasonLabel(r.label)}</span>
                      </li>
                    ))}
                  </ul>
                </Link>
              ))}
        </div>
      )}
      {data && data.pageCount > 1 && <nav aria-label="Score reasons pages" className="mt-5 flex items-center justify-center gap-4">
        <Button variant="secondary" disabled={isFetching || data.page <= 1} onClick={() => setPage(data.page - 1)}>Previous</Button>
        <span>Page {data.page} of {data.pageCount}</span>
        <Button variant="secondary" disabled={isFetching || data.page >= data.pageCount} onClick={() => setPage(data.page + 1)}>Next</Button>
      </nav>}
    </PageTransition>
  )
}
