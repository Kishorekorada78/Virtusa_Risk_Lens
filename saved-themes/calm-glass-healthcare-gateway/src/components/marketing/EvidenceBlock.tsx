import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { CountUp } from '@/components/common/CountUp'
import { httpPublic } from '@/services/api/http'
import { EASE, inView } from '@/lib/motion'

const FALLBACK_COHORT_N = 1000
const FALLBACK_EVENTS_TOTAL = 207
const FALLBACK_CAUGHT = 36
const FALLBACK_BASELINE_CAUGHT = 10
const FALLBACK_MODEL_PCT = 17.4
const FALLBACK_BASELINE_PCT = 4.8

/**
 * Animated model-vs-baseline comparison synced with `/api/public/evidence`
 * (backed by the trained Logistic Regression evaluation artifact).
 */
export function EvidenceBlock() {
  const { data } = useQuery({
    queryKey: ['public-evidence'],
    queryFn: () => httpPublic.evidence(),
    staleTime: 60_000,
    retry: 1,
  })

  const gapStat = data?.stats.find((s) => s.id === 'ev-gap')
  const aucStat = data?.stats.find((s) => s.id === 'ev-auc')
  const totalEvents = data?.eventsTotal ?? FALLBACK_EVENTS_TOTAL
  const cohortN = data?.pilotN ?? FALLBACK_COHORT_N

  // Derive top-5% capture share from evaluation stats when available, or trained artifact constants.
  const matchCaught = gapStat?.trendCaption.match(/Top 5% caught\s+(\d+)\s*\/\s*(\d+)/i)
  const caughtCount = matchCaught ? Number(matchCaught[1]) : FALLBACK_CAUGHT
  const eventsDenom = matchCaught && Number(matchCaught[2]) > 0 ? Number(matchCaught[2]) : totalEvents
  const modelPct =
    eventsDenom > 0 ? Number(((caughtCount / eventsDenom) * 100).toFixed(1)) : FALLBACK_MODEL_PCT
  const baselinePct = FALLBACK_BASELINE_PCT
  const aucLabel = aucStat ? aucStat.value.toFixed(3) : '0.744'

  return (
    <section id="evidence" className="scroll-mt-28 py-16 sm:py-20" aria-labelledby="evidence-title">
      <div className="mx-auto max-w-6xl">
        <div className="gateway-glass rounded-card border border-border p-6 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-accent/40 hover:shadow-card-hover sm:p-10 dark:shadow-none dark:hover:border-accent/40">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="evidence-title" className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              The model, measured against a baseline
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              On the {cohortN.toLocaleString('en-US')}-member held-out validation split ({eventsDenom} events, ROC AUC{' '}
              {aucLabel}), working the top 5% of the ranked list captures {caughtCount} events versus ~
              {FALLBACK_BASELINE_CAUGHT} under random outreach.
            </p>
          </div>
          <span className="rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-muted-strong dark:text-muted">
            {data?.modelProvenance?.modelVersion ?? 'risklens-logreg-v1.0-synthetic'}
          </span>
        </div>

        <div
          className="mt-10 flex flex-col gap-8"
          role="img"
          aria-label={`Model caught ${modelPct} percent versus random baseline ${baselinePct} percent of events in the top 5 percent`}
        >
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-semibold">
                Logistic Regression (top 5% of list · {caughtCount} / {eventsDenom} events)
              </span>
              <span className="font-heading text-2xl font-bold tabular-nums text-accent-strong dark:text-accent">
                <CountUp value={modelPct} decimals={1} />%
              </span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full origin-left rounded-full bg-accent"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: Math.min(1, modelPct / 100) }}
                viewport={inView}
                transition={{ duration: 0.8, ease: [...EASE] }}
              />
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-muted">
                Random baseline (same 5% capacity · ~{FALLBACK_BASELINE_CAUGHT} / {eventsDenom} events)
              </span>
              <span className="font-heading text-2xl font-bold tabular-nums text-muted">
                <CountUp value={baselinePct} decimals={1} />%
              </span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full origin-left rounded-full bg-muted/45"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: Math.min(1, baselinePct / 100) }}
                viewport={inView}
                transition={{ duration: 0.8, ease: [...EASE], delay: 0.15 }}
              />
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
          <p className="max-w-xl text-xs leading-relaxed text-muted">
            Metrics reflect the trained Logistic Regression artifact evaluated on the leakage-safe held-out validation split. Sign in to view full calibration fifths and cumulative capture curves.
          </p>
          <Link
            to="/evidence"
            className="group inline-flex h-11 items-center gap-2 rounded-control px-2 text-sm font-semibold text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:text-accent"
          >
            See the full evidence report
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
        </div>
      </div>
    </section>
  )
}
