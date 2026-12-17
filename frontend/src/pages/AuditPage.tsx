import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  BarChart3,
  ClipboardList,
  Database,
  Download,
  FileCheck2,
  Info,
  Search,
  type LucideIcon,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { ErrorState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { IS_MOCK_MODE } from '@/services/api'
import { useAudit } from '@/services/api/hooks'
import { formatDateTime } from '@/lib/format'
import { EASE, inView } from '@/lib/motion'
import type { AuditAction } from '@/types/domain'

const ACTION_META: Record<AuditAction, { label: string; icon: LucideIcon }> = {
  dataset: { label: 'Data file', icon: Database },
  mapping: { label: 'Column matches', icon: FileCheck2 },
  worklist: { label: 'Patient review list', icon: ClipboardList },
  outreach: { label: 'Follow-up plan', icon: ClipboardList },
  model: { label: 'Scoring method', icon: BarChart3 },
}

type DateRangeFilter = 'all' | '7d' | '30d'

/** Audit log: vertical timeline, animated dots, filters, CSV export. Entries are immutable. */
export function AuditPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useAudit()
  const [action, setAction] = useState<AuditAction | 'all'>('all')
  const [q, setQ] = useState('')
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all')

  const entries = useMemo(() => {
    const query = q.trim().toLowerCase()
    const nowMs = Date.now()
    const maxAgeDays = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : null
    return (data ?? []).filter((e) => {
      if (action !== 'all' && e.action !== action) return false
      if (query) {
        const hay = `${e.title} ${e.actor} ${e.detail} ${e.id}`.toLowerCase()
        if (!hay.includes(query)) return false
      }
      if (maxAgeDays !== null) {
        const diffDays = (nowMs - new Date(e.at).getTime()) / (1000 * 60 * 60 * 24)
        if (diffDays > maxAgeDays) return false
      }
      return true
    })
  }, [data, action, q, dateRange])

  const exportCsv = () => {
    if (!data?.length) return
    const header = 'id,action,title,actor,actor_role,at,detail'
    const rows = data.map((e) =>
      [e.id, e.action, e.title, e.actor, e.actorRole, e.at, e.detail]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(','),
    )
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'risklens-audit-log.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Audit log exported as CSV${IS_MOCK_MODE ? ' (sample entries)' : ''}.`)
  }

  return (
    <PageTransition>
      <PageHeader
        title="Activity history"
        description="A record of important file, column-match, score, and follow-up changes."
        actions={
          <Button variant="secondary" onClick={exportCsv} disabled={!data?.length}>
            <Download className="h-4 w-4" aria-hidden />
            Download activity list
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-search">Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              id="audit-search"
              placeholder="Name, change, or file"
              className="w-56 pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-filter">Change type</Label>
          <Select value={action} onValueChange={(v) => setAction(v as AuditAction | 'all')}>
            <SelectTrigger id="audit-filter" className="w-40" aria-label="Filter audit entries by action type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              <SelectItem value="dataset">Data file</SelectItem>
              <SelectItem value="mapping">Column matches</SelectItem>
              <SelectItem value="worklist">Patient review list</SelectItem>
              <SelectItem value="outreach">Follow-up plan</SelectItem>
              <SelectItem value="model">Scoring method</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="audit-range">When</Label>
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRangeFilter)}>
            <SelectTrigger id="audit-range" className="w-40" aria-label="Filter audit entries by date range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All dates</SelectItem>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-xs font-medium text-muted">
          <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          Past activity is saved and cannot be changed.
        </div>
      </div>

      {isError ? (
        <ErrorState
          title="Could not load activity history"
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : (
        <div className="card-panel p-6">
          {isLoading ? (
            <div className="flex flex-col gap-4">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-control" />)}
            </div>
          ) : (
            <ol className="relative flex flex-col">
              {/* Timeline spine */}
              {entries.length > 0 && (
                <div aria-hidden className="absolute bottom-4 left-[19px] top-4 w-px bg-border" />
              )}
              {entries.map((entry, i) => {
                const meta = ACTION_META[entry.action]
                return (
                  <motion.li
                    key={entry.id}
                    className="relative flex gap-4 py-3 pl-0"
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={inView}
                    transition={{ duration: 0.4, ease: [...EASE], delay: Math.min(i, 8) * 0.06 }}
                  >
                    <span
                      className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted"
                      aria-hidden
                    >
                      <motion.span
                        initial={{ scale: 0 }}
                        whileInView={{ scale: 1 }}
                        viewport={inView}
                        transition={{ duration: 0.2, ease: [...EASE], delay: Math.min(i, 8) * 0.05 }}
                      >
                        <meta.icon className="h-4 w-4" />
                      </motion.span>
                    </span>
                    <div className="min-w-0 flex-1 pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{entry.title}</span>
                        <Badge variant="neutral">{meta.label}</Badge>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                        <span>{entry.actor} ({entry.actorRole.replace('_', ' ')})</span>
                        <span className="tabular-nums">{formatDateTime(entry.at)}</span>
                        <code className="font-mono text-[11px]">{entry.id}</code>
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{entry.detail}</p>
                    </div>
                  </motion.li>
                )
              })}
              {entries.length === 0 && (
                <li className="py-8 text-center text-sm text-muted">
                  No entries for this filter yet.{' '}
                  {(action !== 'all' || q || dateRange !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAction('all')
                        setQ('')
                        setDateRange('all')
                      }}
                      className="font-semibold text-accent underline-offset-4 hover:underline"
                    >
                      Reset filters
                    </button>
                  )}
                </li>
              )}
            </ol>
          )}
          <p className="mt-2 border-t border-border pt-4 text-xs text-muted">
            {IS_MOCK_MODE
              ? 'Sample audit entries, not real events. Entries cannot be edited or deleted in the product design; this demo keeps the same rule.'
              : 'Audit entries are append-only and cannot be edited or deleted.'}
          </p>
        </div>
      )}
    </PageTransition>
  )
}
