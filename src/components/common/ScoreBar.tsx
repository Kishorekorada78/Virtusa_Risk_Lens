import { motion } from 'framer-motion'
import { EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** Risk-score bar that animates cleanly on mount using GPU scaleX (origin left). */
export function ScoreBar({
  score,
  className,
  trackClassName,
}: {
  score: number
  className?: string
  trackClassName?: string
}) {
  return (
    <div
      role="img"
      aria-label={`Risk score ${score} out of 100`}
      className={cn('h-1.5 overflow-hidden rounded-full bg-surface-2', className, trackClassName)}
    >
      <motion.div
        className="h-full w-full origin-left rounded-full bg-accent"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: Math.min(1, Math.max(0, score / 100)) }}
        transition={{ duration: 0.55, ease: EASE }}
      />
    </div>
  )
}
