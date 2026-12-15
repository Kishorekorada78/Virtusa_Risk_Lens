import { useRef, useEffect, useState } from 'react'
import { useLocation, Outlet } from 'react-router-dom'
import { Menu, PanelLeft, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react'
import { Sidebar, type SidebarMode } from '@/components/layout/Sidebar'
import { SidebarNav } from '@/components/layout/SidebarNav'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { TopBarNotifications } from '@/components/layout/NotificationsMenu'
import { ProfileMenu } from '@/components/layout/ProfileMenu'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { PageTransition } from '@/components/common/PageTransition'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tip } from '@/components/ui/tooltip'
import { useSession } from '@/services/session'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const SIDEBAR_STORAGE_KEY = 'risklens.sidebar.mode'

function readSidebarMode(): SidebarMode {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_STORAGE_KEY)
    if (raw === 'expanded' || raw === 'collapsed' || raw === 'hidden') return raw
  } catch {
    // Storage unavailable (private mode) — fall back to expanded.
  }
  return 'expanded'
}

const NEXT_SIDEBAR_MODE: Record<SidebarMode, SidebarMode> = {
  expanded: 'collapsed',
  collapsed: 'hidden',
  hidden: 'expanded',
}

const SIDEBAR_TOGGLE_LABEL: Record<SidebarMode, string> = {
  expanded: 'Collapse sidebar',
  collapsed: 'Hide sidebar',
  hidden: 'Show sidebar',
}

/**
 * App shell: 3-state animated desktop sidebar (drawer on mobile), glass top bar
 * with sidebar toggle, breadcrumb, command palette (Cmd/Ctrl+K), notifications,
 * theme toggle, and profile menu.
 */
export function AppShell() {
  const { user } = useSession()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLDivElement>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(readSidebarMode)
  const [edgeSidebarOpen, setEdgeSidebarOpen] = useState(false)

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  const updateSidebarMode = (next: SidebarMode) => {
    setSidebarMode(next)
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next)
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }

  if (!user) return null

  const ToggleIcon =
    sidebarMode === 'hidden'
      ? PanelLeftOpen
      : sidebarMode === 'collapsed'
        ? PanelLeftClose
        : PanelLeft
  const displayedSidebarMode = sidebarMode === 'hidden' && edgeSidebarOpen ? 'expanded' : sidebarMode

  return (
    <div className="workspace-shell flex h-dvh overflow-hidden">
      {sidebarMode === 'hidden' && (
        <button
          type="button"
          aria-label="Reveal navigation"
          title="Move your pointer here to reveal navigation"
          onMouseEnter={() => setEdgeSidebarOpen(true)}
          onFocus={() => setEdgeSidebarOpen(true)}
          onClick={() => {
            setEdgeSidebarOpen(false)
            updateSidebarMode('expanded')
          }}
          className="fixed inset-y-0 left-0 z-10 hidden w-3 cursor-e-resize border-0 bg-transparent focus-visible:bg-accent/15 lg:block"
        />
      )}
      <Sidebar
        mode={displayedSidebarMode}
        onModeChange={updateSidebarMode}
        onPointerLeave={() => {
          if (sidebarMode === 'hidden') setEdgeSidebarOpen(false)
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="shrink-0 lg:px-6 lg:pt-3">
          <header className="nav-glass mx-auto flex h-16 max-w-[1232px] items-center gap-2 border-b border-border px-3 sm:px-4 lg:rounded-card lg:border lg:shadow-card">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <Tip label={SIDEBAR_TOGGLE_LABEL[sidebarMode]}>
              <button
                type="button"
                aria-label={SIDEBAR_TOGGLE_LABEL[sidebarMode]}
                aria-expanded={sidebarMode !== 'hidden'}
                onClick={() => updateSidebarMode(NEXT_SIDEBAR_MODE[sidebarMode])}
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground lg:inline-flex"
              >
                <ToggleIcon className="h-5 w-5" aria-hidden />
              </button>
            </Tip>
            <Breadcrumb />
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open command palette"
                className="hidden h-10 items-center gap-2.5 rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-muted transition-colors hover:border-primary/50 hover:text-foreground md:inline-flex dark:bg-surface-2/60 dark:hover:border-accent/50"
              >
                <Search className="h-4 w-4" aria-hidden />
                <span>Search</span>
                <kbd className="rounded-sm border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-muted-strong dark:text-muted">
                  {isMac ? '⌘K' : 'Ctrl K'}
                </kbd>
              </button>
              <button
                type="button"
                aria-label="Open command palette"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-foreground md:hidden"
              >
                <Search className="h-5 w-5" aria-hidden />
              </button>
              <TopBarNotifications />
              <ThemeToggle />
              <ProfileMenu />
            </div>
          </header>
        </div>

        <div ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">
          {/* Enter-only page transition (keyed remount). Exit animations are
              intentionally omitted here: AnimatePresence's wait-mode exit can
              hang when a Radix Sheet/dialog is open during navigation. */}
          <PageTransition key={pathname} className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6 md:py-8">
            <Outlet />
          </PageTransition>
        </div>
      </div>

      {/* Mobile drawer navigation */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="max-w-xs p-0">
          <SheetTitle className="px-6 pb-2 pt-6">Navigation</SheetTitle>
          <div className="overflow-y-auto pb-6">
            <SidebarNav role={user.role} collapsed={false} onNavigate={() => setDrawerOpen(false)} idPrefix="drawer" />
          </div>
        </SheetContent>
      </Sheet>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}
