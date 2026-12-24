import { riskStyle } from '@/lib/riskStyle'
import { clinicalReasonLabel } from '@/lib/clinicalLanguage'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { TierChip } from '@/components/common/TierChip'
import { ScoreBar } from '@/components/common/ScoreBar'
import { ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { ReasonBars } from '@/components/common/ReasonBars'
import { Badge } from '@/components/ui/badge'
import { NumberStepper } from '@/components/common/NumberStepper'
import { IS_MOCK_MODE } from '@/services/api'
import { useWorklist, useMarkReviewed, useHomeStats, useSetCapacity } from '@/services/api/hooks'
import { formatDate, initialsOf } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MemberDetail, Tier, WorklistStatusFilter } from '@/types/domain'

type TierFilter = Tier | 'all'
type SortKey = 'score' | 'tier' | 'recent'

const PAGE_SIZE = 8

/** Worklist: filters, hoverable table, side drawer (Sheet) on row click, paging. */
export function WorklistPage() {
  const [tier, setTier] = useState<TierFilter>('all')
  const [statusFilter, setStatusFilter] = useState<WorklistStatusFilter>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey>('score')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<MemberDetail | null>(null)

  const { data, isFetching, isError, error, refetch } = useWorklist({
    tier,
    status: statusFilter,
    q,
    sort,
    page,
    pageSize: PAGE_SIZE,
  })
  const { data: homeData } = useHomeStats()
  const setCapacity = useSetCapacity()
  const markReviewed = useMarkReviewed()

  const dataSource = data?.items[0]?.dataSource ?? homeData?.dataSource

  return (
    <>
      <PageTransition>
        <PageHeader
          title="Patient review list"
          description="Records are ordered by the sample score. A score out of 100 is not a percent chance or diagnosis. A rounded score of 0 does not rule out risk."
          dataSource={dataSource}
        />

        {/* Filters */}
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="worklist-search">Record or condition</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input
                id="worklist-search"
                placeholder="Record code or Type 1 diabetes"
                className="w-52 pl-9"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tier-filter">Risk level</Label>
            <Select
              value={tier}
              onValueChange={(v) => {
                setTier(v as TierFilter)
                setPage(1)
              }}
            >
              <SelectTrigger id="tier-filter" className="w-36" aria-label="Filter by risk level">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="lower">Low incl. 0</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="status-filter">Review status</Label>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as WorklistStatusFilter)
                setPage(1)
              }}
            >
              <SelectTrigger id="status-filter" className="w-40" aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="outreach">Follow-up planned</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sort-by">Order by</Label>
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger id="sort-by" className="w-44" aria-label="Sort worklist">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="score">Score (highest first)</SelectItem>
                <SelectItem value="tier">Risk level</SelectItem>
                <SelectItem value="recent">Recently checked</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {homeData && (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium leading-none text-foreground">Records to review each week</span>
              <NumberStepper
                value={homeData.capacity.value}
                onChange={(v) =>
                  setCapacity.mutate(v, {
                    onError: (err) => toast.error(getErrorMessage(err, 'Could not update capacity.')),
                  })
                }
                label="Records to review each week"
              />
            </div>
          )}
          <p className="ml-auto pb-3 text-xs text-muted" aria-live="polite">
            {isError ? 'Could not load the list' : data ? `${data.total} records · page ${data.page} of ${data.pageCount}` : 'Loading…'}
          </p>
        </div>

        {isError ? (
          <ErrorState
            title="Could not load worklist"
            error={error}
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        ) : (
          <>
            {/* Table scrolls inside its own container on narrow screens */}
            <div className="card-panel overflow-x-auto">
              <Table>
                <caption className="sr-only">
                  Patient review list ordered by sample risk score.{IS_MOCK_MODE ? ' Sample data, not real results.' : ''}
                </caption>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-28 whitespace-nowrap">Record code</TableHead>
                    <TableHead className="min-w-40">Reported conditions</TableHead>
                    <TableHead className="whitespace-nowrap">Age</TableHead>
                    <TableHead className="whitespace-nowrap">Score / 100</TableHead>
                    <TableHead className="whitespace-nowrap">Risk level</TableHead>
                    <TableHead className="min-w-28">Main score reason</TableHead>
                    <TableHead className="whitespace-nowrap">Status</TableHead>
                    <TableHead className="whitespace-nowrap">Last checked</TableHead>
                    <TableHead className="w-20 text-right"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isFetching && !data
                    ? [...Array(6)].map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={9}><Skeleton className="h-8 w-full" /></TableCell>
                        </TableRow>
                      ))
                    : data?.items.map((m) => {
                        const reason = m.reasons[0]
                        const statusLabel = m.outreach
                          ? 'Follow-up planned'
                          : m.lastReviewedAt
                            ? 'Reviewed'
                            : 'New'
                        return (
                          <TableRow
                            key={m.id}
                            className="cursor-pointer"
                            onClick={() => setSelected(m)}
                          >
                            <TableCell>
                              <span className="block max-w-44 break-all font-mono text-xs font-medium text-foreground">{m.id}</span>
                            </TableCell>
                            <TableCell className="min-w-40">
                              {m.reportedConditions?.trim()
                                ? m.reportedConditions.split(', ').map(condition => (
                                    <span key={condition} className="block font-medium text-foreground">{condition}</span>
                                  ))
                                : <span className="text-muted">Not recorded</span>}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-muted">{m.ageBand}</TableCell>
                            <TableCell className="whitespace-nowrap">
                              <span className="flex items-center gap-2">
                                <ScoreBar tier={m.tier} score={m.riskScore} className="w-14" />
                                <span className={`text-sm font-bold tabular-nums ${riskStyle(m.tier, m.riskScore).ink}`}>{m.riskScore}</span>
                              </span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap"><TierChip tier={m.tier} score={m.riskScore} /></TableCell>
                            <TableCell className="max-w-36">
                              <span className="block truncate text-muted">{reason?.label ?? 'None recorded'}</span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <Badge variant={m.outreach || m.lastReviewedAt ? 'soft' : 'neutral'}>
                                {statusLabel}
                              </Badge>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-muted">{formatDate(m.lastReviewedAt)}</TableCell>
                            <TableCell className="whitespace-nowrap text-right">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelected(m)
                                }}
                              >
                                Review
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  {data && data.items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="py-10 text-center text-sm text-muted">
                        No members match these filters.{' '}
                        {(tier !== 'all' || statusFilter !== 'all' || q) && (
                          <button
                            type="button"
                            onClick={() => {
                              setTier('all')
                              setStatusFilter('all')
                              setQ('')
                              setPage(1)
                            }}
                            className="font-semibold text-accent underline-offset-4 hover:underline"
                          >
                            Reset filters
                          </button>
                        )}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Paging */}
            {data && data.pageCount > 1 && (
              <div className="mt-4 flex items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={data.page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                  Previous
                </Button>
                <span className="px-2 text-sm font-medium text-muted">
                  Page {data.page} of {data.pageCount}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(data.pageCount, p + 1))}
                  disabled={data.page >= data.pageCount}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            )}
          </>
        )}
      </PageTransition>

      {/* Member quick drawer — kept outside the page transition so its portal
          unmounts independently of the route change */}
      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        {selected && (
          <SheetContent>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-3">
                <Avatar className="h-11 w-11">
                  <AvatarFallback>{initialsOf(selected.id)}</AvatarFallback>
                </Avatar>
                <span>
                                Record {selected.id}
                  <SheetDescription className="mt-0.5 flex flex-wrap gap-x-3">
                    <span className="tabular-nums">Age {selected.ageBand}</span>
                    <span>{selected.reportedConditions}</span>
                    <span className="tabular-nums">Score {selected.riskScore}</span>
                    {(IS_MOCK_MODE || selected.dataSource === 'sample') && <span>Sample data</span>}
                  </SheetDescription>
                </span>
              </SheetTitle>
            </SheetHeader>

            <div className="mt-2 flex items-center gap-3">
              <TierChip tier={selected.tier} score={selected.riskScore} />
              <p className="text-xs text-muted">
                Last checked {formatDate(selected.lastReviewedAt)}
              </p>
            </div>

            <div className="mt-5">
              <h3 className="font-heading text-sm font-semibold text-muted">
                    Main score reasons
              </h3>
              <div className="mt-3">
                <ReasonBars reasons={selected.reasons} max={4} compact />
              </div>
            </div>

            <p className="mt-5 rounded-control bg-surface-2 p-3 text-xs leading-relaxed text-muted-strong dark:text-muted">
              {clinicalReasonLabel(selected.summary)}
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <Link
                to={`/member/${selected.id}`}
                className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
              >
                Open full member page
              </Link>
              <Button
                variant="secondary"
                className="w-full"
                status={markReviewed.isPending ? 'loading' : 'idle'}
                onClick={() =>
                  markReviewed.mutate(selected.id, {
                    onSuccess: () => {
                      toast.success(`${selected.id} marked reviewed${IS_MOCK_MODE ? ' (sample)' : ''}.`)
                      setSelected(null)
                    },
                    onError: (err) => toast.error(getErrorMessage(err, 'Could not mark member reviewed.')),
                  })
                }
              >
                {markReviewed.isPending ? '' : 'Mark reviewed'}
              </Button>
            </div>

            <p className="mt-4 text-xs text-muted">
              Reasons explain the model’s score. They are not a diagnosis.
            </p>
          </SheetContent>
        )}
      </Sheet>
    </>
  )
}
