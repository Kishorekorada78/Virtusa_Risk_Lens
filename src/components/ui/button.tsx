import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Loader2 } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { EASE } from '@/lib/motion'

export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 rounded-control text-sm font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent hover:bg-accent-strong dark:hover:bg-accent-strong',
        secondary: 'border border-border bg-surface text-foreground hover:border-accent/45 hover:bg-accent-soft/60 dark:hover:border-accent/50 dark:hover:bg-surface-2',
        ghost: 'text-foreground hover:bg-surface-2',
        icon: 'rounded-full text-muted hover:bg-surface-2 hover:text-foreground',
        link: 'text-accent-strong underline-offset-4 hover:underline dark:text-accent dark:hover:text-accent-strong',
      },
      size: {
        sm: 'h-9 px-3.5',
        md: 'h-11 px-5',
        lg: 'h-12 px-6 text-base',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export type ButtonStatus = 'idle' | 'loading' | 'success'

export interface ButtonProps
  extends Omit<
      ButtonHTMLAttributes<HTMLButtonElement>,
      'style' | 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'onAnimationEnd' | 'onAnimationIteration'
    >,
    VariantProps<typeof buttonVariants> {
  /** Controlled async status: idle → loading → success → idle. */
  status?: ButtonStatus
  /** One-time shine sweep on mount (main CTA only). */
  shine?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, status = 'idle', shine = false, children, disabled, ...props }, ref) => {
    const reduceMotion = useReducedMotion()

    return (
      <motion.button
        ref={ref}
        data-variant={variant}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || status === 'loading'}
        whileHover={variant === 'primary' ? { y: -2 } : undefined}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.18, ease: EASE }}
        {...props}
      >
        {/* One-time shine sweep on mount for the main CTA */}
        {shine && !reduceMotion && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          >
            <motion.span
              className="absolute inset-y-0 w-1/3 -skew-x-12 bg-white/25"
              initial={{ x: '-150%' }}
              animate={{ x: '350%' }}
              transition={{ duration: 0.9, delay: 0.4, ease: EASE }}
            />
          </span>
        )}

        <AnimatePresence mode="popLayout" initial={false}>
          {status === 'loading' ? (
            <motion.span
              key="loading"
              className="inline-flex items-center"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15, ease: EASE }}
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              <span className="sr-only">Working…</span>
            </motion.span>
          ) : status === 'success' ? (
            <motion.span
              key="success"
              className="inline-flex items-center"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2, ease: EASE }}
            >
              <Check className="h-4 w-4" aria-hidden />
              <span className="sr-only">Done</span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              className="inline-flex items-center gap-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12, ease: EASE }}
            >
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    )
  },
)
Button.displayName = 'Button'
