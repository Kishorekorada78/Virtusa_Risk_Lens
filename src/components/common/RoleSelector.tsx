import { motion } from 'framer-motion'
import type { Role } from '@/types/domain'
import { cn } from '@/lib/utils'

const OPTIONS: { value: Role; label: string }[] = [
  { value: 'care_manager', label: 'Care manager' },
  { value: 'data_engineer', label: 'Data engineer' },
]

/**
 * Segmented role selector with a sliding highlight pill (Framer Motion
 * layoutId). Radiogroup semantics with roving tab index.
 */
export function RoleSelector({
  value,
  onChange,
  label = 'Role',
  name,
}: {
  value: Role
  onChange: (role: Role) => void
  label?: string
  name?: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
      {label && <span className="text-sm font-semibold text-foreground">{label}</span>}
      <div className="relative inline-flex w-fit rounded-full border border-border bg-surface-2 p-1">
        {OPTIONS.map((opt) => {
          const active = value === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(opt.value)}
              className={cn(
                'relative h-10 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
                active ? 'text-foreground' : 'text-muted-strong hover:text-foreground dark:text-muted dark:hover:text-foreground',
              )}
            >
              {active && (
                <motion.span
                  aria-hidden
                  layoutId={name ? `role-pill-${name}` : 'role-pill'}
                  className="absolute inset-0 rounded-full border border-border bg-surface"
                  transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                />
              )}
              <span className="relative">{opt.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
