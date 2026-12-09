import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { pageMotion } from '@/lib/motion'

/** Route content wrapper: fade + 8px upward slide on enter/exit. */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={pageMotion.initial}
      animate={pageMotion.animate}
      exit={pageMotion.exit}
      transition={pageMotion.transition}
      className={className}
    >
      {children}
    </motion.div>
  )
}
