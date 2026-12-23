import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  BarChart3,
  Activity,
  FlaskConical,
  CalendarDays,
  Gauge,
  ClipboardCheck,
  ClipboardList,
  FileUp,
  Home,
  ScrollText,
  Users,
  UserRoundCheck,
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
        { to: '/mapping', label: 'Match and approve columns', icon: ClipboardCheck },
        { to: '/monitoring', label: 'Data and score checks', icon: Gauge },
        { to: '/access-requests', label: 'Care Manager approvals', icon: UserRoundCheck },
      ],
    },
    {
      label: 'Review',
      items: [
        { to: '/disease-risk', label: 'Disease score research', icon: Activity },
        { to: '/research-workflow', label: 'Research score review', icon: FlaskConical },
        { to: '/received-scores', label: 'Received scores', icon: Gauge },
        { to: '/worklist', label: 'Patient review list', icon: ClipboardList, end: true },
        { to: '/follow-ups', label: 'Follow-up calls and visits', icon: CalendarDays },
        { to: '/members', label: 'Score reasons', icon: Users, end: true },
      ],
    },
    {
      label: 'Insight',
      items: [
        { to: '/evidence', label: 'Model test report', icon: BarChart3 },
        { to: '/audit', label: 'Activity history', icon: ScrollText },
      ],
    },
  ]
  const allowed: Record<Role, string[]> = {
    care_manager: ['/home', '/received-scores', '/disease-risk', '/research-workflow', '/worklist', '/follow-ups', '/members', '/evidence', '/audit'],
    data_engineer: ['/upload', '/mapping', '/monitoring', '/access-requests', '/disease-risk', '/research-workflow', '/evidence', '/audit'],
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
                        'workspace-nav-item relative isolate flex h-10 items-center overflow-hidden rounded-control text-sm font-semibold transition-colors',
                        collapsed ? 'justify-center gap-0 px-0' : 'gap-3 px-3',
                        isActive
                          ? cn(
                              'text-accent-strong dark:text-white',
                              !collapsed && 'pl-4',
                            )
                          : 'text-muted hover:bg-surface-2/80 hover:text-foreground',
                      )}
                    >
                      {isActive && (
                        <>
                          <motion.span
                            aria-hidden
                            layoutId={`${idPrefix}-active-surface`}
                            className="workspace-nav-selection absolute inset-0 -z-10 rounded-[inherit]"
                            transition={{ duration: reduceMotion ? 0 : DUR.nav, ease: EASE }}
                          />
                          <span aria-hidden className="absolute left-1.5 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent" />
                        </>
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
