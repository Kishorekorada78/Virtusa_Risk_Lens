import { SendScores } from './SendScores'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ApiError, http } from '@/services/api/http'
import type { Monitoring } from '@/services/workspaceInsights'
import { formatDateTime } from '@/lib/format'
import { ErrorState } from '@/components/common/QueryState'

const riskGroup = (tier: string) => tier.toLowerCase() === 'low' ? 'lower' : tier.toLowerCase()

type Upload = Monitoring['datasets'][number]
export interface Scores {
  runId: string | null
  completedAt: string | null
  horizon: string | null
  patients: { memberId: string; reportedConditions?: string | null; ageBand: string | null; visits90d: number; chronicCount: number; score: number; tier: string }[]
}

export function PatientScores({ datasets }: { datasets: Upload[] }) {
  const [selected, setSelected] = useState('')
  const upload = datasets.find(d => d.id === selected) ?? datasets[0]
  if (!upload) return null
  return <section className="card-surface space-y-4 p-5">
    <h2 className="font-heading text-lg font-semibold">Patient scores</h2>
    <select aria-label="Uploaded dataset" className="w-full rounded-xl border border-border bg-surface-2 p-3 text-sm"
      value={upload.id} onChange={event => setSelected(event.target.value)}>
      {datasets.map(d => <option key={d.id} value={d.id}>{d.name} · {formatDateTime(d.uploadedAt)} · {d.rows} rows · {d.id.slice(0, 8)}</option>)}
    </select>
    <Results key={upload.id} upload={upload} />
  </section>
}

function Results({ upload }: { upload: Upload }) {
  const query = useQuery({
    queryKey: ['patient-scores', upload.id, upload.status],
    queryFn: () => http.get<Scores>('/insights/monitoring/' + upload.id + '/scores'),
    retry: false,
  })
  if (query.isError) return query.error instanceof ApiError && query.error.status === 404
    ? <p>Patient scores are unavailable. Check the selected upload and restart the updated backend.</p>
    : <ErrorState title="Could not load patient scores" error={query.error} onRetry={() => void query.refetch()} />
  if (!query.data) return <p>Loading patient scores…</p>
  if (!query.data.completedAt) return <p>No completed run for this upload. <Link className="text-accent" to="/mapping">Review column matches</Link></p>
  return <>
    {query.data.runId ? <SendScores key={query.data.runId} runId={query.data.runId} count={query.data.patients.length} /> :
      <p>Restart the updated backend to send scores to a Care Manager.</p>}
    <ScoreTable data={query.data} />
  </>
}

export function ScoreTable({ data }: { data: Scores }) {
  const { patients, completedAt, horizon } = data
  const [search, setSearch] = useState('')
  const [tier, setTier] = useState('')
  const [page, setPage] = useState(0)
  const matches = patients.filter(p => (!tier || riskGroup(p.tier) === tier) && p.memberId.toLowerCase().includes(search.trim().toLowerCase()))
  const start = Math.min(page, Math.max(0, Math.ceil(matches.length / 15) - 1)) * 15
  const counts = ['high', 'medium', 'lower'].map(t => patients.filter(p => riskGroup(p.tier) === t).length)
  return <>
    <p className="text-sm text-muted">Scored · {completedAt && formatDateTime(completedAt)} · Hospitalisation risk over {horizon}</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {['Unique patients scored', 'High risk', 'Medium risk', 'Lower risk'].map((label, i) =>
        <div key={label} className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{label}</p>
          <strong className="text-xl">{[patients.length, ...counts][i]}</strong></div>)}
    </div>
    <div className="flex flex-wrap gap-3">
      <input type="search" aria-label="Search patient ID" placeholder="Search patient ID" className="min-w-0 flex-1 rounded-xl border border-border bg-surface-2 p-2"
        value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} />
      <select aria-label="Risk group" className="rounded-xl border border-border bg-surface-2 p-2" value={tier}
        onChange={e => { setTier(e.target.value); setPage(0) }}>
        <option value="">All risk groups</option><option value="high">High</option><option value="medium">Medium</option><option value="lower">Lower</option>
      </select>
    </div>
    <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
      <thead className="text-xs text-muted"><tr>{['Patient ID','Reported conditions','Age band','ED visits (90 days)','Chronic conditions','Score / 100','Risk group'].map(label => <th className="pr-4 pb-2" key={label}>{label}</th>)}</tr></thead>
      <tbody>{matches.slice(start, start + 15).map(p => <tr key={p.memberId} className="border-t border-border/60">
        <td className="py-3 pr-4 font-mono">{p.memberId}</td><td className="pr-4">{p.reportedConditions || 'Not recorded'}</td><td>{p.ageBand || '—'}</td><td>{p.visits90d}</td><td>{p.chronicCount}</td>
        <td className="font-semibold">{p.score}</td><td className="capitalize">{p.tier}</td>
      </tr>)}</tbody>
    </table></div>
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <span className="mr-auto">{matches.length ? (start + 1) + '–' + Math.min(start + 15, matches.length) + ' of ' + matches.length : 'No matching patients'}</span>
      <button className="text-accent disabled:opacity-40" disabled={!start} onClick={() => setPage(start / 15 - 1)}>Previous</button>
      <button className="text-accent disabled:opacity-40" disabled={start + 15 >= matches.length} onClick={() => setPage(start / 15 + 1)}>Next</button>
    </div>
  </>
}

