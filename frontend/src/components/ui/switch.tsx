import { useId, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SwitchProps {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  defaultChecked?: boolean
  disabled?: boolean
  id?: string
  'aria-label'?: string
  className?: string
}

/**
 * Spring-thumb switch (hand-rolled, role="switch"): accent fill when on, and a
 * check icon fades in inside the thumb. Hit area is 44px via padding.
 */
export function Switch({
  checked: controlled,
  onCheckedChange,
  defaultChecked = false,
  disabled = false,
  id: idProp,
  className,
  ...aria
}: SwitchProps) {
  const autoId = useId()
  const id = idProp ?? autoId
  const [uncontrolled, setUncontrolled] = useState(defaultChecked)
  const checked = controlled ?? uncontrolled

  const toggle = () => {
    if (disabled) return
    const next = !checked
    setUncontrolled(next)
    onCheckedChange?.(next)
  }

  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      onClick={toggle}
      className={cn(
        'group inline-flex h-11 w-[72px] items-center rounded-full p-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...aria}
    >
      <span
        className={cn(
          'relative flex h-6 w-[52px] items-center rounded-full border transition-colors duration-200',
          checked ? 'border-accent bg-accent' : 'border-border bg-surface-2',
        )}
      >
        <motion.span
          className={cn(
            'absolute flex h-5 w-5 items-center justify-center rounded-full shadow-sm',
            checked ? 'bg-surface' : 'left-[2px] bg-surface border border-border',
          )}
          animate={{ x: checked ? 26 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        >
          <AnimatePresence initial={false}>
            {checked && (
              <motion.span
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.4 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-center"
              >
                <Check className="h-3 w-3 text-accent" strokeWidth={3} aria-hidden />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
      </span>
    </button>
  )
}
