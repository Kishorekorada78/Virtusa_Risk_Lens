import type { ReactNode } from 'react'
import { SampleDataNote } from '@/components/common/SampleDataNote'
import type { DataSourceKind } from '@/types/domain'

/** Standard page header: title, description, actions slot, conditional sample-data note. */
export function PageHeader({
  title,
  description,
  actions,
  sampleData = true,
  dataSource,
}: {
  title: string
  description?: string
  actions?: ReactNode
  sampleData?: boolean
  dataSource?: DataSourceKind
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
        {sampleData && <SampleDataNote dataSource={dataSource} className="mt-2" />}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
