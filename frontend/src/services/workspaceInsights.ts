import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/services/api/http'

export interface ScorePoint {
  scoredAt: string
  effectiveDate: string | null
  score: number
  tier: string
  modelVersion: string
  horizon: string
}
export interface RiskAlert {
  id: string
  memberId: string
  score: number
  previousScore: number | null
  modelVersion: string
  scoredAt: string
  read: boolean
}
export interface FollowUp {
  id: string
  memberId: string
  owner: string
  dueDate: string
  channel: string
  status: 'assigned' | 'completed'
}
export interface Monitoring {
  datasets: { id: string; name: string; uploadedAt: string; status: string; rows: number; validRows: number
    quarantinedRows: number; missingCellPct: number; duplicates: number; invalidDates: number }[]
  runs: { id: string; completedAt: string; status: string; modelVersion: string; dataOrigin: string
    scored: number; quarantined: number; highThreshold: number; mediumThreshold: number }[]
  validation: { modelVersion: string; dataOrigin: string; horizon: string; rocAuc: number | null
    prAuc: number | null; brier: number | null; calibrationGap: number | null; testRows: number | null } | null
  latestDistribution: Distribution | null
  previousDistribution: Distribution | null
}
interface Distribution { completedAt: string; scored: number; meanScore: number | null; highCount: number }

export function useScoreHistory(id: string) {
  return useQuery({ queryKey: ['score-history', id], queryFn: () => http.get<ScorePoint[]>(`/insights/members/${encodeURIComponent(id)}/history`) })
}
export function useRiskAlerts(enabled: boolean) {
  return useQuery({ queryKey: ['risk-alerts'], queryFn: () => http.get<RiskAlert[]>('/insights/alerts'), enabled, refetchInterval: enabled ? 60_000 : false })
}
export function useReadAlert() {
  const cache = useQueryClient()
  return useMutation({ mutationFn: (id: string) => http.post<void>(`/insights/alerts/${id}/read`),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['risk-alerts'] }) })
}
export function useFollowUps(status: 'assigned' | 'completed') {
  return useQuery({ queryKey: ['follow-ups', status], queryFn: () => http.get<FollowUp[]>('/insights/follow-ups', { status }) })
}
export function useUpdateFollowUp() {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string; dueDate?: string; status?: 'assigned' | 'completed' }) =>
      http.patch<FollowUp>(`/insights/follow-ups/${id}`, patch),
    onSuccess: () => {
      for (const key of [['follow-ups'], ['member'], ['members'], ['home'], ['pipeline'], ['audit']])
        void cache.invalidateQueries({ queryKey: key })
    },
  })
}
export function useMonitoring() {
  return useQuery({ queryKey: ['workspace-monitoring'], queryFn: () => http.get<Monitoring>('/insights/monitoring'), staleTime: 30_000 })
}
