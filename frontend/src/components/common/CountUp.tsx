import { useEffect, useRef } from 'react'
import { animate, useInView, useReducedMotion } from 'framer-motion'
import { EASE } from '@/lib/motion'
import { formatNumber } from '@/lib/format'

/**
 * Numbers count up on first view. Renders a plain span (a11y-friendly);
 * jumps straight to the final value under prefers-reduced-motion.
 */
export function CountUp({
  value,
  decimals = 0,
  duration = 0.9,
  className,
}: {
  value: number
  decimals?: number
  duration?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-10% 0px' })
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || !inView) return
    if (reduceMotion) {
      el.textContent = formatNumber(value, decimals)
      return
    }
    const controls = animate(0, value, {
      duration,
      ease: [...EASE],
      onUpdate: (v) => {
        el.textContent = formatNumber(v, decimals)
      },
    })
    return () => controls.stop()
  }, [inView, value, decimals, duration, reduceMotion])

  return (
    <span ref={ref} className={className}>
      {formatNumber(reduceMotion ? value : 0, decimals)}
    </span>
  )
}
