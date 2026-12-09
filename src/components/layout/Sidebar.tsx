import { Activity } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { SidebarNav } from '@/components/layout/SidebarNav'
import { ROLE_LABELS, useSession } from '@/services/session'

const WORKSPACE_LABELS = {
  care_manager: 'Care-team workspace',
  data_engineer: 'Data-engineering workspace',
} as const

/**
 * Standalone floating side navbar: individual rounded card panel with brand
 * header, grouped navigation links, and signed-in role card (desktop only;
 * mobile uses the top-bar drawer).
 */
export function Sidebar() {
  const { user } = useSession()
  if (!user) return null

  return (
    <aside aria-label="Sidebar" className="hidden shrink-0 lg:flex lg:py-3 lg:pl-3">
      <div className="flex w-[248px] flex-col rounded-card border border-border bg-surface shadow-card dark:bg-surface-chrome">
        <div className="border-b border-border/70 px-4 py-4">
          <Logo />
          <p className="mt-1 pl-[46px] text-[11px] font-medium text-muted">
            {WORKSPACE_LABELS[user.role]}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto py-4">
          <SidebarNav role={user.role} idPrefix="side" />
        </div>

        <div className="border-t border-border/70 p-3">
          <div className="rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-muted">Signed in as</p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">{ROLE_LABELS[user.role]}</p>
            <p className="truncate text-[11px] text-muted">{user.name}</p>
          </div>
          <p className="mt-2.5 flex items-center gap-1.5 px-1 text-[11px] text-muted">
            <Activity className="h-3 w-3 shrink-0 text-primary" aria-hidden />
            <span>Sample data, not real results</span>
          </p>
        </div>
      </div>
    </aside>
  )
}
