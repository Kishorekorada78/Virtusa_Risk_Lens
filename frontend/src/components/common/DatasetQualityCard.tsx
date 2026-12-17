import { Database } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatDateTime } from '@/lib/format'
import type { DatasetQualitySummary, DatasetSummary } from '@/types/domain'
import { cn } from '@/lib/utils'
import { clinicalFieldLabel } from '@/lib/clinicalLanguage'

/** Compact dataset quality summary for Upload and Mapping pages. */
export function DatasetQualityCard({
  dataset,
  quality,
  title = 'File quality check',
  className,
}: {
  dataset?: DatasetSummary | null
  quality: DatasetQualitySummary
  title?: string
  className?: string
}) {
  const columns = quality.columnsDetected ?? []
  const previewColumns = columns.slice(0, 6)
  const extraCount = Math.max(0, columns.length - previewColumns.length)

  return (
    <div className={cn('card-surface p-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-accent" aria-hidden />
          <h2 className="font-heading text-base font-semibold">{title}</h2>
        </div>
        {dataset && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="soft">{dataset.id}</Badge>
            <span className="text-xs text-muted">{dataset.name}</span>
          </div>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-control border border-border bg-surface-2/60 px-3 py-2">
          <dt className="text-[11px] font-medium text-muted">Records</dt>
          <dd className="mt-0.5 font-heading text-base font-bold tabular-nums text-foreground">
            {quality.rowCount.toLocaleString('en-US')}
          </dd>
        </div>
        <div className="rounded-control border border-border bg-surface-2/60 px-3 py-2">
          <dt className="text-[11px] font-medium text-muted">Columns</dt>
          <dd className="mt-0.5 font-heading text-base font-bold tabular-nums text-foreground">
            {quality.columnCount.toLocaleString('en-US')}
          </dd>
        </div>
        <div className="rounded-control border border-border bg-surface-2/60 px-3 py-2">
          <dt className="text-[11px] font-medium text-muted">Blank values</dt>
          <dd className="mt-0.5 font-heading text-base font-bold tabular-nums text-foreground">
            {quality.missingCellPct}%
          </dd>
        </div>
        <div className="rounded-control border border-border bg-surface-2/60 px-3 py-2">
          <dt className="text-[11px] font-medium text-muted">Repeated record codes</dt>
          <dd className="mt-0.5 font-heading text-base font-bold tabular-nums text-foreground">
            {quality.duplicateMemberIds}
          </dd>
        </div>
        <div className="rounded-control border border-border bg-surface-2/60 px-3 py-2">
          <dt className="text-[11px] font-medium text-muted">Dates needing correction</dt>
          <dd className="mt-0.5 font-heading text-base font-bold tabular-nums text-foreground">
            {quality.invalidDates}
          </dd>
        </div>
      </dl>

      {(previewColumns.length > 0 || dataset?.uploadedAt) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {previewColumns.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted">File columns:</span>
              {previewColumns.map((col) => (
                <code key={col} className="rounded-sm bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  <span title={`CSV header: ${col}`}>{clinicalFieldLabel(col)}</span>
                </code>
              ))}
              {extraCount > 0 && <span className="text-xs text-muted">+{extraCount} more</span>}
            </div>
          )}
          {dataset?.uploadedAt && (
            <span className="text-xs text-muted">Uploaded {formatDateTime(dataset.uploadedAt)}</span>
          )}
        </div>
      )}
    </div>
  )
}
