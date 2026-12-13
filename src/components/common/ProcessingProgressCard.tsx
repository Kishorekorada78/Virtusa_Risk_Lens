import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Loader2 } from 'lucide-react'
import { EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

export interface ProcessingStepItem {
  id: string
  label: string
}

/**
 * Animated multi-stage loading card for CSV upload, validation, and ML scoring.
 * Advances smoothly through visible stages while async work runs.
 */
export function ProcessingProgressCard({
  active,
  title,
  subtitle,
  steps,
  stepIntervalMs = 1100,
  className,
}: {
  active: boolean
  title: string
  subtitle?: string
  steps: readonly ProcessingStepItem[]
  stepIntervalMs?: number
  className?: string
}) {
  const reduceMotion = useReducedMotion()
  const [currentStep, setCurrentStep] = useState(0)

  useEffect(() => {
    if (!active) {
      setCurrentStep(0)
      return
    }
    setCurrentStep(0)
    if (steps.length <= 1) return
    const timer = window.setInterval(() => {
      setCurrentStep((prev) => (prev < steps.length - 1 ? prev + 1 : prev))
    }, stepIntervalMs)
    return () => window.clearInterval(timer)
  }, [active, steps.length, stepIntervalMs])

  if (!active) return null

  const pct = Math.min(0.92, Math.max(0.18, (currentStep + 1) / Math.max(steps.length, 1) * 0.9))

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: EASE }}
      className={cn(
        'card-surface overflow-hidden border-accent/40 p-5',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-strong dark:text-accent">
          {!reduceMotion && (
            <span className="absolute inset-0 animate-ping rounded-full bg-accent/20" aria-hidden />
          )}
          <Loader2 className={cn('relative h-5 w-5', !reduceMotion && 'animate-spin')} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-heading text-sm font-semibold text-foreground">{title}</p>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-strong dark:text-accent">
              Processing…
            </span>
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
      </div>

      {/* Animated progress bar track */}
      <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <motion.div
          className="h-full origin-left rounded-full bg-accent"
          initial={{ scaleX: 0.12 }}
          animate={{ scaleX: pct }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: EASE }}
        />
        {!reduceMotion && (
          <motion.div
            aria-hidden
            className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-white/45 to-transparent"
            animate={{ x: ['-100%', '350%'] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: 'linear' }}
          />
        )}
      </div>

      <ol className="mt-4 grid gap-2 sm:grid-cols-2">
        {steps.map((step, i) => {
          const isDone = i < currentStep
          const isCurrent = i === currentStep
          return (
            <li
              key={step.id}
              className={cn(
                'flex items-center gap-2.5 rounded-control border px-3 py-2 text-xs transition-colors duration-200',
                isDone && 'border-primary/25 bg-mint/45 text-foreground dark:bg-mint/25',
                isCurrent && 'border-accent/40 bg-accent-soft/70 font-semibold text-foreground',
                !isDone && !isCurrent && 'border-border bg-surface-2/40 text-muted',
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                  isDone && 'bg-primary text-white',
                  isCurrent && 'bg-accent text-on-accent',
                  !isDone && !isCurrent && 'bg-surface-2 text-muted',
                )}
              >
                {isDone ? (
                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                ) : isCurrent ? (
                  <Loader2 className={cn('h-3 w-3', !reduceMotion && 'animate-spin')} aria-hidden />
                ) : (
                  <span className="text-[10px] font-bold">{i + 1}</span>
                )}
              </span>
              <span className="truncate">{step.label}</span>
            </li>
          )
        })}
      </ol>
    </motion.div>
  )
}
