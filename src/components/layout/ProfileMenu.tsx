import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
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
import { IS_MOCK_MODE } from '@/services/api'
import { useSession } from '@/services/session'

const ROLE_LABEL: Record<string, string> = {
  care_manager: 'Care manager',
  data_engineer: 'Data engineer',
}

/** Profile menu: profile, settings (sample-only), sign out. */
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
          className="flex h-11 items-center gap-2 rounded-full pr-3 pl-1.5 transition-colors hover:bg-surface-2"
        >
          <Avatar>
            <AvatarFallback>{initialsOfName(user.name)}</AvatarFallback>
          </Avatar>
          <span className="hidden text-sm font-semibold md:inline">{user.name}</span>
          <ChevronDown className="hidden h-4 w-4 text-muted md:inline" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
        <div className="flex flex-col gap-1 px-3 pb-2">
          <span className="text-sm font-semibold text-foreground">{user.name}</span>
          <span className="text-xs text-muted">{user.email}</span>
          <Badge variant="soft" className="mt-1 w-fit">
            {ROLE_LABEL[user.role]}
          </Badge>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            toast.info(
              IS_MOCK_MODE
                ? 'Profile editing is out of scope for this sample build.'
                : `${user.name} (${ROLE_LABEL[user.role]})${user.org ? ` · ${user.org}` : ''}`,
            )
          }
        >
          <UserRound aria-hidden />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() =>
            toast.info(
              IS_MOCK_MODE
                ? 'Settings are sample-only in this build.'
                : 'Role and organization permissions are managed by your backend administrator.',
            )
          }
        >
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
