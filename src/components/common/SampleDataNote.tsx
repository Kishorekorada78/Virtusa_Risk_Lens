import { IS_MOCK_MODE } from '@/services/api'
import type { DataSourceKind } from '@/types/domain'
import { cn } from '@/lib/utils'

/**
 * Sample-data caption conditional on actual data provenance / API mode.
 * Hidden when connected to live production data unless explicitly forced.
 */
export function SampleDataNote({
  className,
  dataSource,
  force = false,
}: {
  className?: string
  dataSource?: DataSourceKind
  force?: boolean
}) {
  const showSample = force || dataSource === 'sample' || (IS_MOCK_MODE && dataSource !== 'production')
  if (!showSample) return null

  return (
    <p className={cn('text-xs font-medium text-muted', className)}>
      Sample data, not real results
    </p>
  )
}
