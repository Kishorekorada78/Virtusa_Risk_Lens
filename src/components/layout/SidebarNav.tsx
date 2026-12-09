import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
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
import type { Role } from '@/types/domain'
import { EASE } from '@/lib/motion'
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
  onNavigate,
  idPrefix,
}: {
  role: Role
  collapsed?: boolean
  onNavigate?: () => void
  idPrefix: string
}) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-5 px-3">
      {navGroupsFor(role).map((group) => (
        <div key={group.label}>
          {!collapsed && (
            <p className="px-3 pb-1.5 text-xs font-semibold text-muted">
              {group.label}
            </p>
          )}
          <ul className="flex flex-col gap-1">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} onClick={onNavigate} className="block">
                  {({ isActive }) => (
                    <span
                      className={cn(
                        'relative flex h-10 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'border border-accent/20 bg-accent-soft pl-4 text-accent-strong dark:border-accent/35 dark:bg-accent-soft dark:text-white'
                          : 'text-muted hover:bg-surface-2/80 hover:text-foreground',
                      )}
                    >
                      {isActive && (
                        <motion.span
                          aria-hidden
                          layoutId={`${idPrefix}-side-indicator`}
                          className="absolute left-1.5 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent"
                          transition={{ duration: 0.22, ease: EASE }}
                        />
                      )}
                      <item.icon
                        className={cn('h-4 w-4 shrink-0', isActive && 'text-accent-strong dark:text-accent')}
                        aria-hidden
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
