import { motion } from 'framer-motion'
import type { ComponentProps } from 'react'
import { EASE, inView } from '@/lib/motion'
import { cn } from '@/lib/utils'

type PathInitial = ComponentProps<typeof motion.path>['initial']
type PathInView = ComponentProps<typeof motion.path>['whileInView']

/**
 * Tiny inline sparkline. Stroke uses currentColor so it inherits text-accent.
 * Line draws in via pathLength on first view.
 */
export function Sparkline({
  data,
  className,
  width = 72,
  height = 30,
}: {
  data: number[]
  className?: string
  width?: number
  height?: number
}) {
  if (data.length < 2) return null
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const stepX = width / (data.length - 1)
  const points = data.map((v, i) => {
    const x = i * stepX
    const y = height - 4 - ((v - min) / range) * (height - 8)
    return [x, y] as const
  })
  const linePath = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${width.toFixed(1)},${height} L0,${height} Z`
  const [lastX, lastY] = points[points.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden
      className={cn('text-primary', className)}
      fill="none"
    >
      <motion.path
        d={areaPath}
        fill="currentColor"
        fillOpacity={0.14}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={inView}
        transition={{ duration: 0.6, ease: [...EASE] }}
      />
      <motion.path
        d={linePath}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        // Numeric pathLength is valid at runtime; framer-motion's SVG typings in
        // this version only accept it via a double cast.
        initial={{ pathLength: 0, opacity: 0.4 } as unknown as PathInitial}
        whileInView={{ pathLength: 1, opacity: 1 } as unknown as PathInView}
        viewport={inView}
        transition={{ duration: 0.7, ease: [...EASE] }}
      />
      <motion.circle
        cx={lastX}
        cy={lastY}
        r={2.5}
        fill="currentColor"
        initial={{ scale: 0 }}
        whileInView={{ scale: 1 }}
        viewport={inView}
        transition={{ duration: 0.3, ease: EASE, delay: 0.5 }}
      />
    </svg>
  )
}
