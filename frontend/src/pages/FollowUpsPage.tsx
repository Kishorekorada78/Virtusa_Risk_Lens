import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { CalendarDays, Check } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useFollowUps, useUpdateFollowUp, type FollowUp } from '@/services/workspaceInsights'

function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function FollowUpCard({ item }: { item: FollowUp }) {
  const [date, setDate] = useState(item.dueDate)
  const update = useUpdateFollowUp()
  const save = (patch: { dueDate?: string; status?: 'assigned' | 'completed' }) => update.mutate(
    { id: item.id, ...patch },
    { onSuccess: () => toast.success('Follow-up updated.'), onError: e => toast.error(getErrorMessage(e, 'Could not update follow-up.')) },
  )
  return (
    <article className="card-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link className="font-heading font-semibold text-accent hover:underline" to={`/member/${encodeURIComponent(item.memberId)}`}>Record {item.memberId}</Link>
          <p className="mt-1 text-sm text-muted">Care manager: {item.owner} · {item.channel === 'phone' ? 'Phone call' : item.channel} · Due {item.dueDate}</p>
        </div>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold">{item.status === 'completed' ? 'Completed' : 'Assigned'}</span>
      </div>
      {item.status === 'assigned' && <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">Reschedule
          <Input type="date" min={localToday()} value={date} onChange={e => setDate(e.target.value)} />
        </label>
        <Button variant="secondary" disabled={update.isPending || !date || date === item.dueDate || date < localToday()}
          onClick={() => save({ dueDate: date })}><CalendarDays className="h-4 w-4" /> Save date</Button>
        <Button variant="secondary" disabled={update.isPending} onClick={() => save({ status: 'completed' })}>
          <Check className="h-4 w-4" /> Complete
        </Button>
      </div>}
    </article>
  )
}

export function FollowUpsPage() {
  const [filter, setFilter] = useState<'assigned' | 'completed'>('assigned')
  const query = useFollowUps(filter)
  const items = query.data ?? []
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Follow-up calls and visits" description="See planned calls or visits, change their dates, and mark them complete." sampleData={false} />
      <div className="mb-5 flex gap-2" aria-label="Follow-up status">
        {(['assigned', 'completed'] as const).map(status => <Button key={status} variant={filter === status ? 'primary' : 'secondary'}
          aria-pressed={filter === status} onClick={() => setFilter(status)}>{status === 'assigned' ? 'Assigned' : 'Completed'}</Button>)}
      </div>
      {query.isLoading ? <p className="text-muted">Loading follow-ups…</p> : query.isError ?
        <ErrorState title="Could not load follow-ups" error={query.error} onRetry={() => void query.refetch()} /> :
        items.length ? <div className="grid gap-4">{items.map(item => <FollowUpCard key={item.id} item={item} />)}</div> :
        <div className="card-surface p-6 text-sm text-muted">No {filter === 'assigned' ? 'planned' : 'completed'} follow-ups found. Plan one from a patient record.</div>}
    </div>
  )
}
