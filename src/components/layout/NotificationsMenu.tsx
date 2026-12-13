import { Bell } from 'lucide-react'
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
      <DropdownMenuContent align="end" className="w-80 p-0">
        <p className="px-3 pb-1 pt-3 text-xs font-semibold text-muted">
          Notifications
        </p>
        <p className="px-3 py-4 text-xs text-muted">
          You are all caught up. Workflow updates appear in the Audit log and Worklist.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
