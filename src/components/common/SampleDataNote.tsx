import { cn } from '@/lib/utils'

/** "Sample data, not real results" caption, shown next to mock figures. */
export function SampleDataNote({ className }: { className?: string }) {
  return (
    <p className={cn('text-xs font-medium text-muted', className)}>
      Sample data, not real results
    </p>
  )
}
