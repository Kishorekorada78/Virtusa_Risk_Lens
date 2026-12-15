import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus } from 'lucide-react'
import { Tip } from '@/components/ui/tooltip'
import { EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * Capacity stepper: 44px +/− buttons and a number that rolls vertically
 * on change. Spring transition, full aria labelling.
 */
export function NumberStepper({
  value,
  onChange,
  min = 1,
  max = 40,
  label,
  className,
}: {
  value: number
  onChange: (next: number) => void
  min?: number
  max?: number
  label: string
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Tip label="Decrease">
        <button
          type="button"
          aria-label={`${label}: decrease`}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors duration-150 hover:border-accent/60 hover:bg-surface-2 disabled:opacity-40"
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
      </Tip>
      <span
        aria-label={`${label}: ${value}`}
        className="relative flex h-11 w-16 items-center justify-center overflow-hidden rounded-control border border-border bg-surface-2"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            className="font-heading text-lg font-bold tabular-nums"
            initial={{ y: 22, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -22, opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <Tip label="Increase">
        <button
          type="button"
          aria-label={`${label}: increase`}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors duration-150 hover:border-accent/60 hover:bg-surface-2 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </Tip>
    </div>
  )
}
