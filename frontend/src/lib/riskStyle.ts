import type { Tier } from '@/types/domain'

// Keep the model's configured tiers. A rounded zero is a display-only distinction.
const styles = {
  high: { label: 'High risk', badge: 'bg-red-600 text-white dark:bg-red-400 dark:text-red-950', ink: 'text-red-700 dark:text-red-400' },
  medium: { label: 'Medium risk', badge: 'bg-orange-400 text-orange-950', ink: 'text-orange-700 dark:text-orange-400' },
  lower: { label: 'Low risk', badge: 'bg-yellow-300 text-yellow-950', ink: 'text-yellow-800 dark:text-yellow-300' },
  zero: { label: 'No risk (demo)', badge: 'bg-green-400 text-green-950', ink: 'text-green-700 dark:text-green-400' },
}

export function riskStyle(tier: Tier, score: number) {
  return styles[score === 0 ? 'zero' : tier]
}
