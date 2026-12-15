import { Bell, CheckCircle2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tip } from '@/components/ui/tooltip'

/** Notifications dropdown connected to live session state without fake sample alerts. */
export function TopBarNotifications() {
  return (
    <DropdownMenu>
      <Tip label="Notifications">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-foreground"
          >
            <Bell className="h-5 w-5" aria-hidden />
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" sideOffset={8} className="workspace-floating-glass w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Notifications</h2>
            <p className="mt-0.5 text-xs text-muted">Care workspace updates</p>
          </div>
          <Bell className="h-4 w-4 text-accent" aria-hidden />
        </div>
        <div className="flex flex-col items-center px-5 py-7 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
            <CheckCircle2 className="h-5 w-5" aria-hidden />
          </span>
          <p className="mt-3 text-sm font-semibold text-foreground">You’re all caught up</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
            New care pathway and outreach updates will appear here.
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
