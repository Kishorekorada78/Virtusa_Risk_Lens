import { PatientScores } from './PatientScores'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/QueryState'
import { useMonitoring } from '@/services/workspaceInsights'
import { formatDateTime } from '@/lib/format'

const metric = (n: number | null | undefined) => n == null ? 'Unavailable' : n.toFixed(3)

export function MonitoringPage() {
  const query = useMonitoring()
  const data = query.data
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Data and score checks" description="Check uploaded files, completed score runs, and available model test results." sampleData={false} />
      {query.isLoading ? <p className="text-muted">Loading monitoring data…</p> : query.isError ?
        <ErrorState title="Could not load monitoring" error={query.error} onRetry={() => void query.refetch()} /> : data && (
        <div className="space-y-5">
          <Link to="/access-requests" className="inline-block text-sm font-semibold text-accent underline">Review Care Manager signups</Link>
          <PatientScores datasets={data.datasets} />
          <section className="card-surface p-6">
            <h2 className="font-heading text-lg font-semibold">Compare recent runs across uploads</h2>
            <p className="mt-1 text-sm text-muted">Compare the two latest completed runs only when they use the same model and high-risk cut-off. Different patient groups can cause changes.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[['Latest score run', data.latestDistribution], ['Previous matching score run', data.previousDistribution]].map(([label, entry]) => {
                const d = typeof entry === 'object' ? entry : null
                return <div key={String(label)} className="rounded-2xl bg-surface-2 p-4">
                  <h3 className="text-sm font-semibold">{label as string}</h3>
                  {d ? <>
                    <p className="mt-1 text-xs text-muted">{formatDateTime(d.completedAt)}</p>
                    <p className="mt-3 text-sm">{d.scored} records scored · Average score {d.meanScore == null ? 'unavailable' : d.meanScore.toFixed(1)}</p>
                    <p className="mt-1 text-sm text-muted">High-risk records {d.scored ? `${(100 * d.highCount / d.scored).toFixed(1)}%` : 'unavailable'}</p>
                  </> : <p className="mt-3 text-sm text-muted">No comparable run available.</p>}
                </div>
              })}
            </div>
            <p className="mt-3 text-xs text-muted">Score changes do not prove the model is accurate. To check accuracy, compare scores with what later happened to patients.</p>
          </section>
          <section className="card-surface p-6">
            <h2 className="font-heading text-lg font-semibold">Model test results</h2>
            <p className="mt-1 text-sm text-muted">Saved results from records kept separate during model testing. These do not show what is happening to patients now.</p>
            {data.validation ? <>
              <p className="mt-4 text-sm font-semibold">{data.validation.modelVersion} · {data.validation.dataOrigin} · {data.validation.horizon}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['ROC AUC (how well scores rank cases)', data.validation.rocAuc], ['PR AUC (ranking of less common cases)', data.validation.prAuc],
                  ['Brier score (score error)', data.validation.brier], ['Calibration gap (score vs. observed difference)', data.validation.calibrationGap],
                ].map(([label, value]) => <div key={label} className="rounded-2xl bg-surface-2 p-4">
                  <p className="text-xs text-muted">{label}</p><p className="mt-1 font-heading text-xl font-semibold">{metric(value as number | null)}</p>
                </div>)}
              </div>
              <p className="mt-3 text-xs text-muted">Separate test records: {data.validation.testRows ?? 'Unavailable'}. Independent checks against real outcomes are needed before patient-care use.</p>
            </> : <p className="mt-4 text-sm text-muted">No completed scoring run is available.</p>}
          </section>
          <section className="card-surface overflow-hidden p-6">
            <h2 className="font-heading text-lg font-semibold">Recent score calculations</h2>
            <p className="mt-1 text-sm text-muted">The 20 latest completed calculations and their score cut-offs.</p>
            {data.runs.length ? <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="text-xs text-muted"><tr><th className="py-2">Finished</th><th>Scoring method</th><th>Records scored</th><th>Records needing correction</th><th>High-risk cut-off</th></tr></thead>
              <tbody>{data.runs.map(r => <tr key={r.id} className="border-t border-border/60">
                <td className="py-3 pr-3">{formatDateTime(r.completedAt)}</td><td className="pr-3">{r.modelVersion}<span className="block text-xs text-muted">{r.dataOrigin}</span></td>
                <td>{r.scored}</td><td>{r.quarantined}</td><td>{r.highThreshold}</td>
              </tr>)}</tbody>
            </table></div> : <p className="mt-4 text-sm text-muted">No completed runs yet.</p>}
          </section>
          <section className="card-surface overflow-hidden p-6">
            <h2 className="font-heading text-lg font-semibold">Data quality</h2>
            <p className="mt-1 text-sm text-muted">Validation results for the 20 most recent uploads.</p>
            {data.datasets.length ? <div className="mt-4 grid gap-3">
              {data.datasets.map(d => <article key={d.id} className="rounded-2xl bg-surface-2 p-4">
                <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{d.name}</h3><span className="text-xs text-muted">{formatDateTime(d.uploadedAt)} · {d.status}</span></div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  {[['Valid records', `${d.validRows}/${d.rows}`], ['Records needing correction', d.quarantinedRows],
                    ['Blank values', `${d.missingCellPct}%`], ['Repeated record codes', d.duplicates], ['Dates needing correction', d.invalidDates]].map(([label, value]) =>
                    <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
                </dl>
              </article>)}
            </div> : <p className="mt-4 text-sm text-muted">No uploads yet. <Link to="/upload" className="text-accent hover:underline">Upload a dataset</Link></p>}
          </section>
        </div>
      )}
    </div>
  )
}
