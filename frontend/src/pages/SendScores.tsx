import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { http } from '@/services/api/http'
import { useSession } from '@/services/session'
import type { Manager } from '@/services/deliveries'

export function SendScores({ runId, count }: { runId: string; count: number }) {
  const { user } = useSession()
  const [id, setId] = useState('')
  const path = '/score-deliveries/' + runId
  const managers = useQuery({ queryKey: ['score-managers', user?.email, runId],
    queryFn: () => http.get<Manager[]>(path + '/managers'), refetchInterval: 20000 })
  const chosen = managers.data?.find(m => m.id === id && !m.sent)
  const send = useMutation({
    mutationFn: (manager: Manager) => http.post<void>(path + '/send/' + manager.id, {}),
    onSuccess: (_, manager) => {
      toast.success('Sent to ' + manager.name + '. They will see a notification in RiskLens.')
      setId('')
    },
    onError: e => toast.error(getErrorMessage(e, 'Could not send scores.')),
    onSettled: () => managers.refetch(),
  })
  const delivered = managers.data?.find(manager => manager.sent)
  if (delivered && !managers.isError) return <div className="rounded-xl border border-border p-4 space-y-2">
    <h3 className="font-semibold">Ward delivery complete</h3>
    <p className="text-sm">Sent to {delivered.name} · {delivered.organization}</p>
    <p className="text-sm text-muted">All {count} scores are in the assigned Care Manager’s inbox.</p>
  </div>
  return <div className="rounded-xl border border-border p-4 space-y-3">
    <h3 className="font-semibold">Ward delivery</h3>
    <p className="text-sm text-muted">{user?.org} · All {count} scores go to the assigned ward.</p>
    {managers.isError ? <ErrorState title="Could not load Care Managers" error={managers.error} onRetry={() => void managers.refetch()} /> :
      managers.isLoading ? <p>Loading Care Managers…</p> : !managers.data?.length ?
      <p className="text-sm">No active Care Managers. <Link to="/access-requests" className="text-accent underline">Review signup requests</Link></p> :
      <div className="flex flex-wrap gap-3">
        <select aria-label="Care Manager" value={chosen?.id ?? ''} onChange={e => setId(e.target.value)}
          disabled={send.isPending} className="min-w-0 max-w-full flex-1 rounded-xl border border-border bg-surface-2 p-2 text-sm">
          <option value="">Choose a Care Manager</option>
          {managers.data.map(m => <option key={m.id} value={m.id} disabled={m.sent}>
            {m.name} · {m.email} · {m.organization}{m.sent ? ' (sent)' : ''}
          </option>)}
        </select>
        <Button disabled={!chosen || !count || send.isPending} onClick={() => chosen && send.mutate(chosen)}>
          <Send className="mr-2 h-4 w-4" />{send.isPending ? 'Sending…' : 'Send scores'}
        </Button>
      </div>}
    {managers.data?.some(m => m.sent) && <p className="text-sm text-muted">Sent to {managers.data.filter(m => m.sent).map(m => m.name).join(', ')}</p>}
  </div>
}
