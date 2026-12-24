import { useQuery } from '@tanstack/react-query'
import { http } from '@/services/api/http'
import { useSession } from '@/services/session'

type Ward = { id: string; name: string; ward: number }

export function WardSelect({ value, change }: { value: string; change: (id: string) => void }) {
  const { user } = useSession()
  const wards = useQuery({
    queryKey: ['wards', user?.email, user?.org],
    queryFn: () => http.get<Ward[]>('/access-requests/wards'),
    refetchOnMount: 'always',
  })
  return <label className="block space-y-2 text-sm font-semibold">
    Ward and Care Manager · {user?.org}
    <select required value={value} onChange={e => change(e.target.value)}
      className="mt-2 block w-full rounded-xl border border-border bg-surface-2 p-3">
      <option value="">Choose the ward for this file</option>
      {wards.data?.map(w => <option key={w.id} value={w.id}>Ward {w.ward} · {w.name}</option>)}
    </select>
    <span className="block font-normal text-muted">{wards.isError ? 'Could not load wards. Refresh to retry.'
      : wards.data?.length === 0 ? 'Approve a Care Manager and assign a ward in Access requests first.'
      : 'Upload one ward per file. Only this Care Manager will receive its scores.'}</span>
  </label>
}
