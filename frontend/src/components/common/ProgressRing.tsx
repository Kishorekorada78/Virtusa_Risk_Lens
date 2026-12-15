import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { EASE, inView } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * Circular progress ring that animates to its value (0–1) on first view.
 * Uses currentColor for the value arc; track uses the border token.
 */
export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  label,
  className,
  children,
}: {
  value: number
  size?: number
  strokeWidth?: number
  label?: string
  className?: string
  children?: ReactNode
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('relative inline-flex items-center justify-center text-accent', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-border"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          whileInView={{ strokeDashoffset: circumference * (1 - Math.min(1, Math.max(0, value))) }}
          viewport={inView}
          transition={{ duration: 0.9, ease: EASE }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}
