import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/common/QueryState'
import { http } from '@/services/api/http'
import { useDeliveries } from '@/services/deliveries'
import { formatDateTime } from '@/lib/format'
import { ScoreTable, type Scores } from './PatientScores'

function download(data: Scores) {
  const rows = [['patient_id', 'reported_conditions', 'age_band', 'ed_visits_90d', 'chronic_condition_count', 'risk_score', 'risk_group', 'horizon'],
    ...data.patients.map(p => [p.memberId, p.reportedConditions, p.ageBand, p.visits90d, p.chronicCount, p.score, p.tier, data.horizon])]
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? '')
    const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'RiskLens-scores-' + data.runId + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function ReceivedScores({ id }: { id: string }) {
  const cache = useQueryClient()
  const scores = useQuery({ queryKey: ['received-scores', id], retry: false, refetchOnWindowFocus: false,
    queryFn: async () => {
      const result = await http.post<Scores>('/score-deliveries/' + id + '/open', {})
      void cache.invalidateQueries({ queryKey: ['score-deliveries'] })
      return result
    } })
  if (scores.isError) return <ErrorState title="Could not open shared scores" error={scores.error} onRetry={() => void scores.refetch()} />
  const data = scores.data
  if (!data) return <p>Opening scores…</p>
  return <>
    <Button variant="secondary" onClick={() => download(data)}>Download scored CSV</Button>
    <ScoreTable data={data} />
  </>
}

export function ScoreInboxPage() {
  const [params] = useSearchParams()
  const inbox = useDeliveries()
  const id = params.get('id')
  const selected = inbox.data?.find(item => item.id === id)
  return <main className="mx-auto max-w-5xl space-y-4">
    <h1 className="font-heading text-2xl font-bold">Received scores</h1>
    {inbox.isError ? <ErrorState title="Could not load received scores" error={inbox.error} onRetry={() => void inbox.refetch()} /> :
      !inbox.data ? <p>Loading inbox…</p> : id ? <section className="card-surface space-y-4 p-5">
        <Link className="text-accent" to="/received-scores">← All received scores</Link>
        {selected ? <>
          <h2 className="font-semibold">{selected.dataset} · {selected.filename}</h2>
          <p className="text-sm text-muted">Sent by {selected.sender} · {formatDateTime(selected.sentAt)}</p>
          <ReceivedScores key={selected.id} id={selected.id} />
        </> : <p>This delivery is unavailable.</p>}
      </section> : inbox.data.length ? inbox.data.map(item =>
        <Link key={item.id} to={'/received-scores?id=' + item.id} className="card-surface block space-y-1 p-5 hover:underline">
          <p className="font-semibold">{!item.opened && <span className="mr-2 text-accent">New</span>}{item.dataset} · {item.filename}</p>
          <p className="text-sm text-muted">{item.scored} scores · {item.sender} · {formatDateTime(item.sentAt)}</p>
        </Link>) : <p>Scores sent to you by a Data Engineer will appear here.</p>}
  </main>
}
