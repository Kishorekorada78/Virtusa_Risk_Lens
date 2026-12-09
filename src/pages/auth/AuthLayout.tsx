import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check } from 'lucide-react'
import { EASE } from '@/lib/motion'

const SHAPES = [
  { className: 'h-64 w-64 rounded-[3rem] bg-primary-dark/35 border-primary/25 dark:bg-accent-soft/50 dark:border-accent/25', x: '8%', y: '10%' },
  { className: 'h-40 w-40 rounded-full bg-white/[0.04] border-white/10 dark:bg-surface-2/70 dark:border-border', x: '58%', y: '8%' },
  { className: 'h-48 w-80 rounded-[2.5rem] bg-white/[0.03] border-white/10 dark:bg-surface-2/50 dark:border-border', x: '36%', y: '48%' },
  { className: 'h-24 w-24 rounded-full bg-primary-dark/45 border-primary/30 dark:bg-primary/15 dark:border-primary/25', x: '78%', y: '62%' },
]

function GeometricBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      {SHAPES.map((shape, i) => (
        <div
          key={i}
          className={`absolute border opacity-75 ${shape.className}`}
          style={{ left: shape.x, top: shape.y }}
        />
      ))}
    </div>
  )
}

/**
 * Auth pages layout: form card on the left (Cloud White); Midnight Navy dark
 * showcase panel on the right with static flat geometric framing (desktop only).
 */
export function AuthLayout({
  title,
  subtitle,
  highlights,
  children,
  footer,
}: {
  title: string
  subtitle: string
  highlights?: string[]
  children: ReactNode
  footer?: ReactNode
}) {
  const reduceMotion = useReducedMotion()

  return (
    <div className="grid min-h-dvh w-full grid-cols-1 lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.5, ease: EASE }}
          className="w-full max-w-md"
        >
          {children}
        </motion.div>
      </div>
      <div className="relative hidden border-l border-border/20 bg-navy text-white lg:block dark:border-border dark:bg-surface">
        <GeometricBackdrop />
        <div className="relative z-10 flex h-full flex-col justify-end p-12 pb-16">
          <div className="max-w-lg">
            <h2 className="font-heading text-2xl font-bold leading-snug text-white">{title}</h2>
            <span className="mt-3 inline-flex items-center rounded-full border border-gold/35 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-light">
              Explainable clinical scoring
            </span>
            <p className="mt-3 text-sm leading-relaxed text-white/80">{subtitle}</p>
            {highlights && highlights.length > 0 && (
              <ul className="mt-5 flex flex-col gap-2.5">
                {highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm text-white/90">
                    <Check className="h-4 w-4 shrink-0 text-blue-bright" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-6 text-xs font-medium text-white/65">
              Everything in this demo uses sample data, not real results.
            </p>
          </div>
        </div>
      </div>
      {footer}
    </div>
  )
}
