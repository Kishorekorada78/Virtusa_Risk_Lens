import { Link } from 'react-router-dom'
import { ArrowUpRight, Bell } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tip } from '@/components/ui/tooltip'

const ITEMS = [
  { id: 'n1', text: 'Mapping approval waiting on 3 required fields', to: '/mapping' },
  { id: 'n2', text: 'MBR-1103 entered the high tier today', to: '/member/MBR-1103' },
  { id: 'n3', text: 'New evidence report is ready to review', to: '/evidence' },
]

/** Sample notifications dropdown (items link to real routes). */
export function TopBarNotifications() {
  return (
    <DropdownMenu>
      <Tip label="Notifications">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Notifications (3 unread, sample)"
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-foreground"
          >
            <Bell className="h-5 w-5" aria-hidden />
            <span
              aria-hidden
              className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border-2 border-surface bg-primary"
            />
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <p className="px-3 pb-1 pt-3 text-xs font-semibold text-muted">
          Notifications
        </p>
        <ul className="flex flex-col px-1.5 pb-1.5">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <Link
                to={item.to}
                className="flex items-start gap-2.5 rounded-control px-3 py-2.5 text-sm font-medium leading-snug transition-colors hover:bg-surface-2"
              >
                <span className="flex-1">{item.text}</span>
                <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <p className="border-t border-border px-3 py-2 text-[11px] text-muted">
          Sample notifications, not real alerts
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
