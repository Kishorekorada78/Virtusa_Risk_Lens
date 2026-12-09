import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { CountUp } from '@/components/common/CountUp'
import { SampleDataNote } from '@/components/common/SampleDataNote'
import { EASE, inView } from '@/lib/motion'

const MODEL = 36
const BASELINE = 5

/**
 * Animated model-vs-baseline comparison: horizontal bars draw in on view.
 * Sample figures: events caught within the top 5% of the list.
 */
export function EvidenceBlock() {
  return (
    <section id="evidence" className="scroll-mt-28 py-16 sm:py-20" aria-labelledby="evidence-title">
      <div className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-10 dark:shadow-none">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="evidence-title" className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              The model, measured against a baseline
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              In a retrospective pilot window, the care team works the highest-risk members first.
              The chart shows the share of hospitalisations found inside the top 5% of the list:
              model versus random selection of the same size.
            </p>
          </div>
          <SampleDataNote />
        </div>

        <div className="mt-10 flex flex-col gap-8" role="img" aria-label={`Model caught ${MODEL} percent versus baseline ${BASELINE} percent of events in the top 5 percent (sample data)`}>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-semibold">Model (top 5% of the list)</span>
              <span className="font-heading text-2xl font-bold tabular-nums text-accent-strong dark:text-accent">
                <CountUp value={MODEL} />%
              </span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full origin-left rounded-full bg-accent"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: MODEL / 100 }}
                viewport={inView}
                transition={{ duration: 0.8, ease: [...EASE] }}
              />
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-muted">Random baseline (same list size)</span>
              <span className="font-heading text-2xl font-bold tabular-nums text-muted">
                <CountUp value={BASELINE} />%
              </span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full origin-left rounded-full bg-muted/45"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: BASELINE / 100 }}
                viewport={inView}
                transition={{ duration: 0.8, ease: [...EASE], delay: 0.15 }}
              />
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
          <p className="max-w-xl text-xs leading-relaxed text-muted">
            One retrospective window, one cohort, sample data only. Designed to be reproduced in a
            pilot before any operational claim. Details and calibration charts live in the evidence
            report.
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
    </section>
  )
}
