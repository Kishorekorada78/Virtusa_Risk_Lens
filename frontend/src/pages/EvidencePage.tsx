import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { StatCard } from '@/components/common/StatCard'
import { Reveal } from '@/components/common/Reveal'
import { EmptyState, ErrorState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useEvidence } from '@/services/api/hooks'
import { useChartColors } from '@/hooks/useChartColors'
import { formatDate } from '@/lib/format'
import type { CalibrationPoint, EvidencePoint } from '@/types/domain'

/** Chart tooltip styled to tokens (literal colours — SVG attrs don't resolve CSS vars). */
function ChartTooltip({ active, payload, label, colors }: any) {
  if (!active || !payload?.length) return null
  return (
    <div
      className="rounded-control border px-3 py-2 text-xs shadow-card"
      style={{ background: colors.surface, borderColor: colors.grid, color: colors.text }}
    >
      <p className="mb-1 font-semibold">{label}</p>
      {payload.map((entry: any) => (
        <p key={entry.dataKey} style={{ color: entry.color }}>
          {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  )
}

function CaughtChart({ caughtCurve, pilotN }: { caughtCurve: EvidencePoint[]; pilotN: number }) {
  const colors = useChartColors()
  if (caughtCurve.length === 0) {
    return <p className="py-12 text-center text-sm text-muted">No model-test comparison is available.</p>
  }

  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Line chart comparing the sample model with a usual random choice as more patient records are reviewed."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={caughtCurve} margin={{ top: 10, right: 16, bottom: 4, left: 10 }}>
          <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="n"
            tick={{ fill: colors.muted, fontSize: 11 }}
            tickFormatter={(n: number) => n.toLocaleString('en-US')}
            axisLine={{ stroke: colors.grid }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: colors.muted, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            label={{
              value: 'Hospital returns found (12 months)',
              angle: -90,
              position: 'insideLeft',
              offset: 0,
              style: { textAnchor: 'middle', fill: colors.muted, fontSize: 11 },
            }}
          />
          <RechartsTooltip content={<ChartTooltip colors={colors} />} cursor={{ stroke: colors.grid }} />
          <Legend
            wrapperStyle={{ fontSize: 12, color: colors.muted }}
            formatter={(value: string) => <span style={{ color: colors.muted }}>{value}</span>}
          />
          <ReferenceLine
            x={pilotN}
            stroke={colors.muted}
            strokeDasharray="4 4"
            label={{ value: 'Test group size', position: 'insideTopRight', fill: colors.muted, fontSize: 11 }}
          />
          <Line
            type="monotone"
            dataKey="model"
            name="Model"
            stroke={colors.accent}
            strokeWidth={2.5}
            dot={{ r: 3, fill: colors.accent, strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="baseline"
            name="Usual random choice"
            stroke={colors.muted}
            strokeWidth={2}
            strokeDasharray="6 5"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function CalibrationChart({ calibration }: { calibration: CalibrationPoint[] }) {
  const colors = useChartColors()
  if (calibration.length === 0) {
    return <p className="py-12 text-center text-sm text-muted">No score-accuracy check is available.</p>
  }

  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Bar chart comparing estimated and observed hospital returns for each score group."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={calibration} margin={{ top: 10, right: 16, bottom: 4, left: 10 }} barGap={6}>
          <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="quintile"
            tick={{ fill: colors.muted, fontSize: 11 }}
            axisLine={{ stroke: colors.grid }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: colors.muted, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            label={{
              value: 'Returns per 100 records',
              angle: -90,
              position: 'insideLeft',
              offset: 0,
              style: { textAnchor: 'middle', fill: colors.muted, fontSize: 11 },
            }}
          />
          <RechartsTooltip content={<ChartTooltip colors={colors} />} cursor={{ fill: colors.accentSoft }} />
          <Legend
            wrapperStyle={{ fontSize: 12 }}
            formatter={(value: string) => <span style={{ color: colors.muted }}>{value}</span>}
          />
          <Bar dataKey="predicted" name="Predicted" fill={colors.accent} radius={[4, 4, 0, 0]} maxBarSize={36} />
          <Bar dataKey="observed" name="Observed" fill={colors.muted} fillOpacity={0.35} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Evidence report: stats, events-caught line chart, calibration by fifths, provenance & method note. */
export function EvidencePage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useEvidence()

  if (isError) {
    return (
      <PageTransition>
        <PageHeader
          title="Model test report"
          description="See how the sample model performed on separate test records and where its scores may be off."
        />
        <ErrorState
          title="Could not load evidence report"
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      </PageTransition>
    )
  }

  const provenance = data?.modelProvenance
  const dataSource = data?.dataSource ?? provenance?.dataSource

  return (
    <PageTransition>
      <PageHeader
        title="Model test report"
        description="Results for the general sample model. Disease-group research scores are shown in Research score review."
        dataSource={dataSource}
        actions={
          provenance && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{provenance.modelVersion}</Badge>
              <Badge variant="soft">Time covered: {provenance.predictionHorizon}</Badge>
              {provenance.scoredAt && (
                <Badge variant="outline">Scored {formatDate(provenance.scoredAt)}</Badge>
              )}
            </div>
          )
        }
      />

      <Tabs defaultValue="cohort">
        <TabsList aria-label="Evidence sections">
          <TabsTrigger value="cohort" indicatorId="evidence">
            Cases found as records reviewed
          </TabsTrigger>
          <TabsTrigger value="calibration" indicatorId="evidence">
            Score accuracy check
          </TabsTrigger>
        </TabsList>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {isLoading || !data
            ? [...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 rounded-card" />)
            : data.stats.map((stat, i) => (
                <Reveal key={stat.id} index={i}>
                  <StatCard stat={stat} className="h-full" />
                </Reveal>
              ))}
        </div>

        <TabsContent value="cohort">
          {data && data.caughtCurve.length === 0 && data.calibration.length === 0 ? (
            <EmptyState
              title="No model test results yet"
              description="Charts will appear after test results are added for a sample patient group."
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="card-surface p-6 lg:col-span-7">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-heading text-base font-semibold">
                    Cases found as more records are reviewed
                  </h2>
                  <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted-strong dark:text-muted">
                    <span aria-hidden className="h-3 w-5 rounded-sm border-t-2 border-dashed border-muted" />
                    dashed = usual method
                  </span>
                </div>
                {data ? (
                  <CaughtChart caughtCurve={data.caughtCurve} pilotN={data.pilotN} />
                ) : (
                  <Skeleton className="h-72 w-full rounded-card" />
                )}
              </div>

              <div className="card-surface p-6 lg:col-span-5">
                <h2 className="font-heading text-base font-semibold">Do scores match what happened?</h2>
                <p className="mt-1 text-xs text-muted">
                  Predicted risk against what actually happened. Closer is better.
                </p>
                <ul className="mt-5 flex flex-col gap-3.5">
                  {(data?.calibration ?? []).map((pt) => {
                    const maxVal = Math.max(...(data?.calibration ?? []).map((p) => Math.max(p.predicted, p.observed)), 1)
                    return (
                      <li key={pt.quintile} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">{pt.quintile}</span>
                          <span className="font-semibold tabular-nums text-muted">
                            {pt.predicted}% / {pt.observed}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                          <div
                            className="h-full rounded-full bg-primary dark:bg-accent"
                            style={{ width: `${Math.min(100, (pt.observed / maxVal) * 100)}%` }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-5 text-xs text-muted">Each line shows predicted / observed.</p>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="calibration">
          <div className="card-surface p-6">
            <div className="mb-4">
              <h2 className="font-heading text-base font-semibold">
                Score check by risk group
              </h2>
              <p className="mt-1 text-xs text-muted">
                For each score group, compare estimated hospital returns with the returns recorded later.
              </p>
            </div>
            {data ? (
              <CalibrationChart calibration={data.calibration} />
            ) : (
              <Skeleton className="h-72 w-full rounded-card" />
            )}
          </div>
        </TabsContent>
      </Tabs>

      <div className="card-surface mt-6 p-6">
        <h2 className="font-heading text-base font-semibold">How this was measured</h2>
        <ul className="mt-4 flex flex-col gap-3">
          {(data?.measuredNote ?? []).map((paragraph, i) => (
            <li key={i} className="text-sm leading-relaxed text-muted">
              {paragraph}
            </li>
          ))}
        </ul>
      </div>
    </PageTransition>
  )
}
