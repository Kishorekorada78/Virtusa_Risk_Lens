import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { initialsOfName } from '@/lib/format'
import { useSession } from '@/services/session'

const ROLE_LABEL: Record<string, string> = {
  care_manager: 'Care manager',
  data_engineer: 'Data engineer',
}

/** Account menu with profile and workspace settings links. */
export function ProfileMenu() {
  const { user, logout } = useSession()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${user.name}`}
          className="workspace-account-trigger flex h-9 items-center gap-1.5 rounded-full pr-2.5 pl-1 transition-colors hover:bg-surface-2"
        >
          <Avatar className="h-7 w-7">
            <AvatarFallback className="text-[11px]">{initialsOfName(user.name)}</AvatarFallback>
          </Avatar>
          <span className="hidden text-[13px] font-semibold md:inline">{user.name}</span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-muted md:inline" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="workspace-floating-glass">
        <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
        <div className="flex flex-col gap-1 px-3 pb-2">
          <span className="text-sm font-semibold text-foreground">{user.name}</span>
          <span className="text-xs text-muted">{user.email}</span>
          <Badge variant="soft" className="mt-1 w-fit">
            {ROLE_LABEL[user.role]}
          </Badge>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/profile')}>
          <UserRound aria-hidden />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/settings')}>
          <Settings aria-hidden />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void logout().then(() => navigate('/login'))
          }}
        >
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
