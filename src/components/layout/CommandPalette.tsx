import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import { useTheme } from 'next-themes'
import {
  ArrowRight,
  LogOut,
  Moon,
  Search,
  Sun,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { navGroupsFor } from '@/components/layout/SidebarNav'
import { ROLE_LABELS, useSession } from '@/services/session'

export interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Command palette (Cmd/Ctrl+K): role-filtered navigation, theme toggle,
 * sign out. Real navigation via react-router.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { user, logout } = useSession()
  const { resolvedTheme, setTheme } = useTheme()
  const groups = useMemo(() => (user ? navGroupsFor(user.role) : []), [user])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  const go = (to: string) => {
    onOpenChange(false)
    navigate(to)
  }

  if (!user) return null
  const isDark = resolvedTheme === 'dark'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-xl p-0"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Command
          label="Command menu"
          className={
            'flex flex-col [&_[cmdk-group]]:px-1.5 [&_[cmdk-group]]:py-1 ' +
            '[&_[cmdk-group]+[cmdk-group]]:mt-1 [&_[cmdk-group]+[cmdk-group]]:border-t [&_[cmdk-group]+[cmdk-group]]:border-border/60 [&_[cmdk-group]+[cmdk-group]]:pt-1.5 ' +
            '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-0.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted ' +
            '[&_[cmdk-item]]:relative [&_[cmdk-item]]:flex [&_[cmdk-item]]:h-9 [&_[cmdk-item]]:cursor-pointer [&_[cmdk-item]]:select-none [&_[cmdk-item]]:items-center [&_[cmdk-item]]:justify-between [&_[cmdk-item]]:gap-3 [&_[cmdk-item]]:rounded-control [&_[cmdk-item]]:px-3 [&_[cmdk-item]]:text-sm [&_[cmdk-item]]:font-medium [&_[cmdk-item]]:text-foreground [&_[cmdk-item]]:outline-none [&_[cmdk-item]]:transition-colors ' +
            '[&_[cmdk-item][aria-selected=true]]:bg-accent-soft [&_[cmdk-item][aria-selected=true]]:text-accent-strong dark:[&_[cmdk-item][aria-selected=true]]:text-white ' +
            '[&_[cmdk-item][aria-selected=true]_.cmdk-icon]:text-accent-strong dark:[&_[cmdk-item][aria-selected=true]_.cmdk-icon]:text-accent ' +
            '[&_[cmdk-item][aria-selected=true]_.cmdk-arrow]:opacity-100'
          }
        >
          <div className="flex h-14 items-center gap-3 border-b border-border pl-4 pr-14">
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            <Command.Input
              placeholder="Search commands or pages"
              autoFocus
              className="h-full w-full bg-transparent text-sm text-foreground !outline-none placeholder:text-muted focus:!outline-none focus-visible:!outline-none"
            />
          </div>

          <Command.List className="max-h-[min(460px,calc(82vh-7rem))] overflow-y-auto overscroll-contain p-2">
            <Command.Empty className="px-4 py-8 text-center text-sm text-muted">
              No matching commands or pages found.
            </Command.Empty>
            {groups.map((group) => (
              <Command.Group key={group.label} heading={group.label}>
                {group.items.map((item) => (
                  <Command.Item
                    key={item.to}
                    value={`${item.label} ${item.to}`}
                    onSelect={() => go(item.to)}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <item.icon
                        className="cmdk-icon h-4 w-4 shrink-0 text-muted transition-colors"
                        aria-hidden
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <ArrowRight
                      className="cmdk-arrow h-3.5 w-3.5 shrink-0 text-muted opacity-0 transition-opacity"
                      aria-hidden
                    />
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
            <Command.Group heading="Actions">
              <Command.Item
                value={isDark ? 'Switch to light theme appearance mode' : 'Switch to dark theme appearance mode'}
                onSelect={() => {
                  onOpenChange(false)
                  setTheme(isDark ? 'light' : 'dark')
                }}
              >
                <span className="flex min-w-0 items-center gap-3">
                  {isDark ? (
                    <Sun className="cmdk-icon h-4 w-4 shrink-0 text-muted transition-colors" aria-hidden />
                  ) : (
                    <Moon className="cmdk-icon h-4 w-4 shrink-0 text-muted transition-colors" aria-hidden />
                  )}
                  <span>{isDark ? 'Switch to light theme' : 'Switch to dark theme'}</span>
                </span>
              </Command.Item>
              <Command.Item
                value="Sign out logout session"
                onSelect={() => {
                  onOpenChange(false)
                  logout()
                  navigate('/login')
                }}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <LogOut className="cmdk-icon h-4 w-4 shrink-0 text-muted transition-colors" aria-hidden />
                  <span>Sign out</span>
                </span>
              </Command.Item>
            </Command.Group>
          </Command.List>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-2/60 px-4 py-2.5 text-[11px] text-muted">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                  ↑↓
                </kbd>
                <span>Navigate</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                  ↵
                </kbd>
                <span>Open</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                  Esc
                </kbd>
                <span>Close</span>
              </span>
            </div>
            <span className="font-medium text-muted-strong">
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
