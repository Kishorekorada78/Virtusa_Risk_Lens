import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  FileUp,
  Home,
  ScrollText,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Tip } from '@/components/ui/tooltip'
import type { Role } from '@/types/domain'
import { DUR, EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

/** Sidebar groups filtered by role, per the permission matrix. */
export function navGroupsFor(role: Role): NavGroup[] {
  const groups: NavGroup[] = [
    { label: 'Overview', items: [{ to: '/home', label: 'Home', icon: Home, end: true }] },
    {
      label: 'Data',
      items: [
        { to: '/upload', label: 'Upload data', icon: FileUp },
        { to: '/mapping', label: 'Mapping approval', icon: ClipboardCheck },
      ],
    },
    {
      label: 'Review',
      items: [
        { to: '/worklist', label: 'Worklist', icon: ClipboardList, end: true },
        { to: '/members', label: 'Member reasons', icon: Users, end: true },
      ],
    },
    {
      label: 'Insight',
      items: [
        { to: '/evidence', label: 'Evidence report', icon: BarChart3 },
        { to: '/audit', label: 'Audit log', icon: ScrollText },
      ],
    },
  ]
  const allowed: Record<Role, string[]> = {
    care_manager: ['/home', '/worklist', '/members', '/evidence', '/audit'],
    data_engineer: ['/upload', '/mapping', '/evidence', '/audit'],
  }
  const set = new Set(allowed[role])
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => set.has(i.to)) }))
    .filter((g) => g.items.length > 0)
}

export function SidebarNav({
  role,
  collapsed = false,
  hidden = false,
  onNavigate,
  idPrefix,
}: {
  role: Role
  collapsed?: boolean
  hidden?: boolean
  onNavigate?: () => void
  idPrefix: string
}) {
  const reduceMotion = useReducedMotion()
  const labelTransition = { duration: reduceMotion ? 0 : DUR.nav * 0.85, ease: EASE }

  return (
    <nav aria-label="Main" className={cn('flex flex-col px-3', collapsed ? 'gap-3' : 'gap-5')}>
      {navGroupsFor(role).map((group) => (
        <div key={group.label}>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.p
                key="group-label"
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={labelTransition}
                className="overflow-hidden whitespace-nowrap px-3 pb-1.5 text-xs font-semibold text-muted"
              >
                {group.label}
              </motion.p>
            )}
          </AnimatePresence>
          <ul className="flex flex-col gap-1">
            {group.items.map((item) => {
              const link = (
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  aria-label={item.label}
                  tabIndex={hidden ? -1 : undefined}
                  className="block rounded-control"
                >
                  {({ isActive }) => (
                    <span
                      className={cn(
                        'relative flex h-10 items-center rounded-control text-sm font-semibold transition-colors',
                        collapsed ? 'justify-center gap-0 px-0' : 'gap-3 px-3',
                        isActive
                          ? cn(
                              'border border-accent/20 bg-accent-soft text-accent-strong dark:border-accent/35 dark:bg-accent-soft dark:text-white',
                              !collapsed && 'pl-4',
                            )
                          : 'text-muted hover:bg-surface-2/80 hover:text-foreground',
                      )}
                    >
                      {isActive && (
                        <motion.span
                          aria-hidden
                          layoutId={`${idPrefix}-side-indicator`}
                          className="absolute left-1.5 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent"
                          transition={{ duration: reduceMotion ? 0 : DUR.base, ease: EASE }}
                        />
                      )}
                      <item.icon
                        className={cn('h-4 w-4 shrink-0', isActive && 'text-accent-strong dark:text-accent')}
                        aria-hidden
                      />
                      <AnimatePresence initial={false}>
                        {!collapsed && (
                          <motion.span
                            key="item-label"
                            initial={reduceMotion ? false : { opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: 'auto' }}
                            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, width: 0 }}
                            transition={labelTransition}
                            className="overflow-hidden whitespace-nowrap truncate"
                          >
                            {item.label}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  )}
                </NavLink>
              )

              return (
                <li key={item.to}>
                  {collapsed && !hidden ? (
                    <Tip label={item.label} side="right">
                      {link}
                    </Tip>
                  ) : (
                    link
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
