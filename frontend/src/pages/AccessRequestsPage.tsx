import { useState } from 'react'
import { useAccessRequests } from '@/services/deliveries'
import { useSession } from '@/services/session'
import { useQueryClient } from '@tanstack/react-query'
import { Check, X, UserRoundCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/components/common/QueryState'
import { httpAccessRequests, type CareManagerAccessRequest } from '@/services/api/http'

export function AccessRequestsPage() {
  const { user } = useSession()
  const cache = useQueryClient()
  const { data: requests = [], isLoading: loading, isError, refetch } = useAccessRequests()
  const [busy, setBusy] = useState<string | null>(null)
  const [wards, setWards] = useState<Record<string, string>>({})
  const decide = async (request: CareManagerAccessRequest, decision: 'approve' | 'reject') => {
    setBusy(request.id)
    try {
      await httpAccessRequests.decide(request.id, decision, decision === "approve" ? Number(wards[request.id]) : undefined)
      toast.success(decision === 'approve' ? `${request.fullName} can now sign in as a Care Manager.` : 'Request rejected.')
      await Promise.all([refetch(), cache.invalidateQueries({ queryKey: ['score-managers'] })])
    } catch (error) { toast.error(getErrorMessage(error, 'Could not update this request.')) }
    finally { setBusy(null) }
  }
  return <main className="mx-auto w-full max-w-5xl space-y-6 p-6 lg:p-10">
    <header><p className="text-sm font-semibold text-accent">{user?.org}</p><h1 className="mt-1 text-3xl font-bold">Care Manager account requests</h1><p className="mt-2 text-muted">Check requests from care team members at your organization. Assign one Care Manager per ward before approval.</p></header>
    <section className="surface-card rounded-card border border-border p-6">
      <Button variant="secondary" onClick={() => void refetch()}>Refresh requests</Button>
      {isError ? <p role="alert">Could not load requests. Please retry.</p> : loading ? <p className="text-muted">Loading requests…</p> : requests.length === 0 ? <div className="py-10 text-center"><UserRoundCheck className="mx-auto h-8 w-8 text-muted"/><p className="mt-3 font-semibold">No requests waiting</p><p className="mt-1 text-sm text-muted">New Care Manager account requests for your organization will appear here.</p></div> : <ul className="divide-y divide-border">{requests.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-5 first:pt-0 last:pb-0"><div><p className="font-semibold">{r.fullName}</p><p className="text-sm text-muted">{r.email}</p><p className="mt-1 text-xs text-muted">Requested {new Date(r.createdAt).toLocaleString()}</p></div><div className="flex flex-wrap items-center gap-2">
        <label className="text-sm">Ward number <input type="number" min={1} max={9999} placeholder="1"
          className="w-24 rounded-lg border border-border bg-surface-2 p-2"
          value={wards[r.id] ?? ''} onChange={e => setWards({ ...wards, [r.id]: e.target.value })} /></label>
        <Button variant="secondary" disabled={busy !== null} onClick={() => void decide(r, 'reject')}><X className="mr-2 h-4 w-4"/>Decline</Button><Button disabled={busy !== null || !/^[1-9][0-9]{0,3}$/.test(wards[r.id] ?? "")} onClick={() => void decide(r, 'approve')}><Check className="mr-2 h-4 w-4"/>Approve</Button></div></li>)}</ul>}
    </section>
  </main>
}
