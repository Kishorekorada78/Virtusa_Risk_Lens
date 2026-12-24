import { motion } from 'framer-motion'
import { Activity, BookOpen, Check, CircleDashed, Rocket, ShieldCheck, type LucideIcon } from 'lucide-react'
import { ErrorState } from '@/components/common/QueryState'
import { IS_MOCK_MODE } from '@/services/api'
import { usePipeline } from '@/services/api/hooks'
import { cn } from '@/lib/utils'
import { EASE, inView } from '@/lib/motion'

const STEP_ICONS: Record<string, LucideIcon> = {
  'step-upload': Check,
  'step-map': BookOpen,
  'step-score': ShieldCheck,
  'step-work': Rocket,
}

const CARE_STEP_DETAILS: Record<string, { label: string; caption: string }> = {
  'step-upload': { label: 'File upload', caption: 'Upload the file to begin' },
  'step-map': { label: 'Column matching', caption: 'Care team checks the information' },
  'step-score': { label: 'Risk scores', caption: 'Waiting for health details to be checked' },
  'step-work': { label: 'Care review', caption: 'Care team call or visit' },
}

/**
 * Pipeline progress card: four steps with animated check marks and a
 * connecting line that draws on view.
 */
export function PipelineCard() {
  const { data, isLoading, isError, error, refetch, isFetching } = usePipeline()

  if (isLoading) {
    return <div className="shimmer h-48 rounded-card border border-border bg-surface dark:shadow-none" />
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load care pathway status"
        error={error}
        onRetry={() => void refetch()}
        isRetrying={isFetching}
        className="h-full"
      />
    )
  }

  const doneCount = data.steps.filter((s) => s.status === 'done').length
  const progressRatio = data.steps.length > 0 ? Math.max(0.1, doneCount / data.steps.length) : 0
  const showSample = IS_MOCK_MODE || data.dataSource === 'sample'

  return (
    <div
      className="card-surface p-6"
      aria-label={`Care pathway: ${data.steps.map((s) => `${CARE_STEP_DETAILS[s.id]?.label ?? s.label} ${s.status}`).join(', ')}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-accent" aria-hidden />
          <h2 className="font-heading text-base font-semibold">Care review progress</h2>
        </div>
        <span className="rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-muted-strong dark:text-muted">
          {showSample ? 'Sample care process' : doneCount >= 3 ? 'Health records ready' : 'Care process active'}
        </span>
      </div>
      {data.steps.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No pipeline steps reported yet.</p>
      ) : (
        <div className="relative mt-6">
          <div aria-hidden className="absolute left-6 right-6 top-5 h-0.5 bg-border">
            <motion.div
              className="h-full origin-left bg-primary"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: progressRatio }}
              viewport={inView}
              transition={{ duration: 0.9, ease: [...EASE] }}
            />
          </div>
          <ol className="relative grid grid-cols-4 gap-2">
            {data.steps.map((step, i) => {
              const StepIcon = STEP_ICONS[step.id] ?? CircleDashed
              return (
                <li key={step.id} className="flex flex-col items-center gap-2 text-center">
                  <span
                    className={cn(
                      'relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 bg-surface',
                      step.status === 'done' &&
                        'border-primary bg-primary text-white ring-4 ring-primary/15 dark:border-primary dark:bg-primary dark:text-navy',
                      step.status === 'active' &&
                        'border-gold bg-gold-soft text-gold-text dark:border-gold dark:bg-gold-soft dark:text-gold',
                      step.status === 'upcoming' &&
                        'border-border bg-surface-2 text-muted-strong dark:text-muted',
                    )}
                  >
                    {step.status === 'done' ? (
                      <motion.span
                        initial={{ scale: 0, rotate: -30 }}
                        whileInView={{ scale: 1, rotate: 0 }}
                        viewport={inView}
                        transition={{ duration: 0.22, ease: EASE, delay: i * 0.1 }}
                      >
                        <Check className="h-5 w-5" strokeWidth={3} aria-hidden />
                      </motion.span>
                    ) : (
                      <StepIcon className="h-4 w-4" aria-hidden />
                    )}
                  </span>
                  <span className={cn('text-xs font-bold', step.status === 'upcoming' ? 'text-muted' : 'text-foreground')}>
                    {CARE_STEP_DETAILS[step.id]?.label ?? step.label}
                  </span>
                  {step.id === 'step-map' && (
                    <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-muted-strong dark:text-muted">
                      Human step
                    </span>
                  )}
                  <span className="hidden text-[11px] leading-tight text-muted sm:block">
                    {step.caption?.replace(/^1 member\(s\) worked$/, '1 record reviewed or assigned').replace('member(s) worked', 'records reviewed or assigned') || CARE_STEP_DETAILS[step.id]?.caption}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}
