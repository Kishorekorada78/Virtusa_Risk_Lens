import { motion, type Variants } from 'framer-motion'
import type { ReactNode } from 'react'
import { EASE, inView, staggerDelay } from '@/lib/motion'
import { cn } from '@/lib/utils'

const variants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
}

/**
 * Fade-up entrance triggered once when scrolled into view.
 * Wrap siblings and pass `index` for a 60ms stagger; movement is dropped
 * automatically for reduced-motion users via MotionConfig.
 */
export function Reveal({
  children,
  index = 0,
  step = 0.06,
  className,
}: {
  children: ReactNode
  index?: number
  step?: number
  className?: string
}) {
  return (
    <motion.div
      className={cn(className)}
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={inView}
      transition={{ duration: 0.5, ease: EASE, ...staggerDelay(index, step) }}
    >
      {children}
    </motion.div>
  )
}
