import { useTheme } from 'next-themes'
import { AnimatePresence, motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import { Tip } from '@/components/ui/tooltip'

/**
 * Round theme switch: the thumb slides on a spring while the sun icon
 * rotates/morphs into the moon. OS theme respected by default (next-themes),
 * user choice persists in localStorage.
 */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <Tip label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label="Toggle colour theme"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        className={`inline-flex items-center rounded-full border border-border bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${compact ? 'h-9 px-1' : 'h-11 px-1.5'}`}
      >
        <span className={`relative flex items-center rounded-full bg-surface shadow-inner ${compact ? 'h-7 w-12' : 'h-8 w-14'}`}>
          <motion.span
            aria-hidden
            className={`absolute left-0.5 flex items-center justify-center rounded-full bg-accent-soft text-accent-strong dark:text-accent ${compact ? 'h-6 w-6' : 'h-7 w-7'}`}
            animate={{ x: isDark ? (compact ? 20 : 28) : 0, rotate: isDark ? 360 : 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? 'moon' : 'sun'}
                className="flex items-center justify-center"
                initial={{ opacity: 0, rotate: isDark ? -90 : 90, scale: 0.6 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: isDark ? 90 : -90, scale: 0.6 }}
                transition={{ duration: 0.2 }}
              >
                {isDark ? (
                  <Moon className="h-4 w-4" aria-hidden />
                ) : (
                  <Sun className="h-4 w-4" aria-hidden />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        </span>
      </button>
    </Tip>
  )
}
