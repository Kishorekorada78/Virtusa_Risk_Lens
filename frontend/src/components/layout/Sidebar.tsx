import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Activity, ChevronsLeft, ChevronsRight, PanelLeftClose } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { SidebarNav } from '@/components/layout/SidebarNav'
import { Tip } from '@/components/ui/tooltip'
import { ROLE_LABELS, useSession } from '@/services/session'
import { IS_MOCK_MODE } from '@/services/api'
import { initialsOfName } from '@/lib/format'
import { DUR, EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

export type SidebarMode = 'expanded' | 'collapsed' | 'hidden'

const WORKSPACE_LABELS = {
  care_manager: 'Care-team workspace',
  data_engineer: 'Clinical data workspace',
} as const

const WIDTH_FOR_MODE: Record<SidebarMode, number> = {
  expanded: 260, // 248px card + 12px left spacing
  collapsed: 84, // 72px icon-only card + 12px left spacing
  hidden: 0,
}

/**
 * Standalone floating side navbar: individual rounded card panel with subtle
 * glassmorphism, three desktop states (expanded, collapsed icon-only, hidden),
 * grouped navigation links, and signed-in role card (desktop only; mobile uses
 * the top-bar drawer).
 */
export function Sidebar({
  mode,
  onModeChange,
  onPointerLeave,
}: {
  mode: SidebarMode
  onModeChange: (next: SidebarMode) => void
  onPointerLeave?: () => void
}) {
  const { user } = useSession()
  const reduceMotion = useReducedMotion()
  const asideRef = useRef<HTMLElement>(null)
  const isCollapsed = mode === 'collapsed'
  const isHidden = mode === 'hidden'
  const [fullyHidden, setFullyHidden] = useState(isHidden)

  useEffect(() => {
    if (!isHidden) {
      setFullyHidden(false)
    }
    if (asideRef.current) {
      asideRef.current.inert = isHidden
    }
  }, [isHidden])

  if (!user) return null

  const transition = { duration: reduceMotion ? 0 : DUR.nav, ease: EASE }

  return (
    <motion.aside
      ref={asideRef}
      aria-label="Sidebar"
      aria-hidden={isHidden}
      onMouseLeave={onPointerLeave}
      initial={false}
      animate={{
        width: WIDTH_FOR_MODE[mode],
        paddingLeft: isHidden ? 0 : 12,
        opacity: isHidden ? 0 : 1,
      }}
      transition={transition}
      onAnimationComplete={() => {
        if (isHidden) setFullyHidden(true)
      }}
      className={cn(
        'relative z-20 hidden shrink-0 overflow-hidden lg:flex lg:py-3',
        isHidden && 'pointer-events-none',
        fullyHidden && 'invisible',
      )}
    >
      <div className="nav-glass workspace-sidebar flex w-full min-w-0 flex-col overflow-hidden rounded-card border border-border shadow-card">
        <div
          className={cn(
            'border-b border-border/70 transition-[padding] duration-200',
            isCollapsed ? 'px-2 py-3.5' : 'px-4 py-4',
          )}
        >
          <div className={cn('flex items-center', isCollapsed ? 'flex-col gap-2' : 'justify-between gap-2')}>
            <Logo markOnly={isCollapsed} className={isCollapsed ? 'justify-center' : undefined} />
            <div className={cn('flex items-center gap-0.5', isCollapsed && 'justify-center')}>
              <Tip label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} side={isCollapsed ? 'right' : 'bottom'}>
                <button
                  type="button"
                  onClick={() => onModeChange(isCollapsed ? 'expanded' : 'collapsed')}
                  aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  tabIndex={isHidden ? -1 : undefined}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                >
                  {isCollapsed ? (
                    <ChevronsRight className="h-4 w-4" aria-hidden />
                  ) : (
                    <ChevronsLeft className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </Tip>
              {!isCollapsed && (
                <Tip label="Hide sidebar" side="bottom">
                  <button
                    type="button"
                    onClick={() => onModeChange('hidden')}
                    aria-label="Hide sidebar"
                    tabIndex={isHidden ? -1 : undefined}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                  >
                    <PanelLeftClose className="h-4 w-4" aria-hidden />
                  </button>
                </Tip>
              )}
            </div>
          </div>
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.p
                key="workspace-label"
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: EASE }}
                className="mt-1 overflow-hidden whitespace-nowrap pl-[46px] text-[11px] font-medium text-muted"
              >
                {WORKSPACE_LABELS[user.role]}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-4">
          <SidebarNav role={user.role} collapsed={isCollapsed} hidden={isHidden} idPrefix="side" />
        </div>

        <div className={cn('border-t border-border/70', isCollapsed ? 'p-2.5' : 'p-3')}>
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <Tip label={`${ROLE_LABELS[user.role]} · ${user.name}`} side="right">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-control border border-border bg-surface-2/70 text-xs font-bold text-foreground"
                  aria-label={`Signed in as ${ROLE_LABELS[user.role]}, ${user.name}`}
                >
                  {initialsOfName(user.name) || 'RL'}
                </div>
              </Tip>
            </div>
          ) : (
            <>
              <div className="rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted">Signed in as</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{ROLE_LABELS[user.role]}</p>
                <p className="truncate text-[11px] text-muted">{user.name}</p>
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 px-1 text-[11px] text-muted">
                <Activity className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                <span className="truncate">
                  {IS_MOCK_MODE ? 'Sample care information' : 'Care records connected'}
                </span>
              </p>
            </>
          )}
        </div>
      </div>
    </motion.aside>
  )
}
