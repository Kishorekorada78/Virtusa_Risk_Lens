import { useAccessRequests, useDeliveries } from '@/services/deliveries'
import { Bell, CheckCircle2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tip } from '@/components/ui/tooltip'
import { useSession } from '@/services/session'
import { useRiskAlerts, useReadAlert } from '@/services/workspaceInsights'
import { getErrorMessage } from '@/components/common/QueryState'
import { formatDate } from '@/lib/format'

export function TopBarNotifications() {
  const { user } = useSession()
  const enabled = user?.role === 'care_manager'
  const alerts = useRiskAlerts(enabled)
  const markRead = useReadAlert()
  const navigate = useNavigate()
  const requests = useAccessRequests()
  const inbox = useDeliveries()
  const pending = requests.data?.length ?? 0
  const incoming = inbox.data?.filter(item => !item.opened) ?? []
  const unread = enabled ? incoming.length + (alerts.data ?? []).filter(a => !a.read).length : pending
  return (
    <DropdownMenu>
      <Tip label="Notifications">
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground">
            <Bell className="h-[18px] w-[18px]" aria-hidden />
            {unread > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />}
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" sideOffset={8} className="workspace-floating-glass w-[min(22rem,calc(100vw-2rem))] p-0">
        {!enabled ? <DropdownMenuItem className="flex flex-col items-start gap-1 p-4" onSelect={() => navigate('/access-requests')}>
          <span className="font-semibold">Care Manager approvals</span>
          <span className="text-sm">{requests.isLoading ? 'Checking requests…' : requests.isError ? 'Open requests to retry' : pending + ' pending · Review requests'}</span>
        </DropdownMenuItem> : <>
        <DropdownMenuItem className="p-4 font-semibold" onSelect={() => navigate('/received-scores')}>
          Received scores · {inbox.isError ? 'Open inbox to retry' : incoming.length + ' new'}
        </DropdownMenuItem>
        {incoming.slice(0, 3).map(item => <DropdownMenuItem key={item.id} className="flex flex-col items-start px-4 py-2"
          onSelect={() => navigate('/received-scores?id=' + item.id)}>
          <span className="font-semibold">{item.dataset} · {item.scored} scores</span>
          <span className="text-xs text-muted">From {item.sender} · {formatDate(item.sentAt)}</span>
        </DropdownMenuItem>)}
        <div className="border-b border-border/70 px-4 py-3">
          <h2 className="text-sm font-semibold">High-score alerts</h2>
          <p className="mt-0.5 text-xs text-muted">Records whose score moved into the high range</p>
        </div>
        {alerts.isLoading ? <p className="p-4 text-sm text-muted">Loading alerts…</p> :
          alerts.isError ? <p className="p-4 text-sm text-danger">Unable to load risk alerts.</p> :
          alerts.data?.length ? <div className="max-h-80 overflow-y-auto p-1">
            {alerts.data.map(a => <DropdownMenuItem key={a.id} className="flex flex-col items-start gap-1 p-3"
              onSelect={() => {
                if (!a.read) markRead.mutate(a.id, { onError: e => toast.error(getErrorMessage(e, 'Could not mark alert read.')) })
                navigate(`/member/${encodeURIComponent(a.memberId)}`)
              }}>
              <span className="text-sm font-semibold">{!a.read ? '● ' : ''}Record {a.memberId} · sample score {a.score}/100</span>
              <span className="text-xs text-muted">{a.previousScore == null ? 'No comparable prior score' : `Previously ${a.previousScore}/100`} · {formatDate(a.scoredAt)}</span>
            </DropdownMenuItem>)}
          </div> : <div className="flex items-center gap-2 p-4 text-sm text-muted"><CheckCircle2 className="h-4 w-4 text-primary" /> No new high-tier alerts.</div>}
        </>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
