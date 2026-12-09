import { useRef, useEffect, useState } from 'react'
import { useLocation, Outlet } from 'react-router-dom'
import { Menu, Search } from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar'
import { SidebarNav } from '@/components/layout/SidebarNav'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { TopBarNotifications } from '@/components/layout/NotificationsMenu'
import { ProfileMenu } from '@/components/layout/ProfileMenu'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { PageTransition } from '@/components/common/PageTransition'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useSession } from '@/services/session'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * App shell: collapsible sidebar (drawer on mobile), top bar with breadcrumb,
 * command palette (Cmd/Ctrl+K), notifications, theme toggle, profile menu.
 * Page content transitions with fade + 8px slide between routes.
 */
export function AppShell() {
  const { user } = useSession()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLDivElement>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  if (!user) return null

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="shrink-0 lg:px-6 lg:pt-3">
          <header className="mx-auto flex h-16 max-w-[1232px] items-center gap-2 border-b border-border bg-surface px-3 sm:px-4 lg:rounded-card lg:border lg:shadow-card dark:bg-surface-chrome">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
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
