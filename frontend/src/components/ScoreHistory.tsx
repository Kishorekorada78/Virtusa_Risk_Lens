import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useScoreHistory } from '@/services/workspaceInsights'
import { useChartColors } from '@/hooks/useChartColors'
import { formatDate } from '@/lib/format'
import { ErrorState } from '@/components/common/QueryState'

export function ScoreHistory({ memberId }: { memberId: string }) {
  const history = useScoreHistory(memberId)
  const colors = useChartColors()
  const points = history.data ?? []
  const latest = points[points.length - 1]
  // Only plot the latest consecutive series with the same model and horizon.
  let start = points.length
  while (start > 0 && points[start - 1].modelVersion === latest?.modelVersion && points[start - 1].horizon === latest?.horizon) start--
  const series = points.slice(start).map(p => ({ ...p, date: new Date(p.scoredAt).toLocaleDateString() }))
  return (
    <section className="card-surface p-6" aria-label="Recorded risk score history">
      <h2 className="font-heading text-base font-semibold">Past sample scores</h2>
      <p className="mt-1 text-xs text-muted">Recorded scores from completed scoring runs, grouped by the latest model and horizon.</p>
      {history.isLoading ? <p className="mt-4 text-sm text-muted">Loading history…</p> :
        history.isError ? <div className="mt-4"><ErrorState title="Could not load score history" error={history.error} onRetry={() => void history.refetch()} /></div> :
        series.length < 2 ? <p className="mt-4 text-sm text-muted">At least two comparable recorded scores are needed to show a trend.</p> : (
          <>
            <div className="mt-4 h-56" role="img" aria-label="Recorded risk scores over scoring dates">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: colors.muted, fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: colors.muted, fontSize: 11 }} width={32} />
                  <Tooltip contentStyle={{ background: colors.surface, borderColor: colors.grid, color: colors.text }} />
                  <Line type="linear" dataKey="score" name="Score out of 100" stroke={colors.accent} strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-muted">{latest?.modelVersion} · {latest?.horizon} · Last scored {formatDate(latest?.scoredAt)}</p>
            <ul className="mt-3 divide-y divide-border/60 text-sm">
              {series.slice().reverse().map((p, i) => <li key={p.scoredAt + i} className="flex justify-between py-2">
                <span className="text-muted">{formatDate(p.scoredAt)}</span><span className="font-semibold">{p.score}/100</span>
              </li>)}
            </ul>
          </>
        )}
    </section>
  )
}
