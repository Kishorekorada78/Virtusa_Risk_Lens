import { motion, useReducedMotion } from 'framer-motion'
import { MemberRow } from '@/components/common/MemberRow'
import { SampleDataNote } from '@/components/common/SampleDataNote'
import { state } from '@/services/mock/data'
import { EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

const TOP = [...state.members].sort((a, b) => b.riskScore - a.riskScore).slice(0, 9)
const STACK = [TOP.slice(0, 3), TOP.slice(3, 6), TOP.slice(6, 9)]
const HEADINGS = ['High tier, today', 'Medium tier, this week', 'Full worklist (sample)']

/**
 * Animated floating stack of three sample list cards for the hero. Cards enter
 * with a stagger, then bob gently (disabled under reduced motion). Each card
 * carries a small header so the stacked edges read as cards, not mixed rows.
 */
export function FloatingCardStack({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion()

  return (
    <div className={cn('relative mx-auto w-full max-w-md select-none pb-36', className)}>
      {STACK.map((members, i) => (
        <motion.div
          key={i}
          className={cn(
            'rounded-card border border-border bg-surface p-4 shadow-card dark:shadow-none',
            i > 0 && 'absolute inset-x-0',
          )}
          style={i > 0 ? { top: i * 52, zIndex: i + 1 } : { zIndex: 0 }}
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1, rotate: reduceMotion ? 0 : (i - 1) * 1.4 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.6, delay: 0.25 + i * 0.18, ease: [...EASE] }}
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-xs font-semibold text-muted">
              {HEADINGS[i]}
            </span>
            <span className="text-xs font-medium text-accent">
              Sample view
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            {members.map((m) => (
              <MemberRow key={m.id} member={m} asLink={false} />
            ))}
          </div>
        </motion.div>
      ))}
      <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center">
        <div className="rounded-full border border-border bg-surface px-3.5 py-1.5 shadow-card dark:shadow-none">
          <SampleDataNote />
        </div>
      </div>
    </div>
  )
}
