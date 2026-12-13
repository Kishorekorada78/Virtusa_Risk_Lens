/**
 * Shared motion tokens. One easing curve, two duration bands, one spring.
 * Animate only transform + opacity; MotionConfig reducedMotion="user" at the
 * app root degrades movement animations to opacity for reduced-motion users.
 */
export const EASE = [0.2, 0.8, 0.2, 1] as const

export const DUR = {
  fast: 0.18,
  base: 0.22,
  nav: 0.25,
  entrance: 0.5,
} as const

export const spring = {
  type: 'spring',
  stiffness: 500,
  damping: 32,
} as const

/** Page transition: fade + 8px upward slide. */
export const pageMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: { duration: DUR.entrance, ease: EASE },
} as const

/** Staggered card entrance delay (60ms per index). */
export const staggerDelay = (index: number, step = 0.06) => ({
  delay: index * step,
})

/** Shared viewport config for once-only in-view entrances. */
export const inView = { once: true, margin: '-40px' } as const
