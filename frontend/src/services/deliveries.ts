import { useQuery } from '@tanstack/react-query'
import { http, httpAccessRequests } from './api/http'
import { useSession } from './session'

export interface Delivery {
  id: string
  dataset: string
  filename: string
  sender: string
  sentAt: string
  scored: number
  opened: boolean
}

export interface Manager {
  id: string
  name: string
  email: string
  organization: string
  sent: boolean
}

export function useAccessRequests() {
  const { user } = useSession()
  return useQuery({ queryKey: ['access-requests', user?.email], queryFn: httpAccessRequests.list,
    enabled: user?.role === 'data_engineer', refetchInterval: 20000 })
}

export function useDeliveries() {
  const { user } = useSession()
  return useQuery({ queryKey: ['score-deliveries', user?.email],
    queryFn: () => http.get<Delivery[]>('/score-deliveries'),
    enabled: user?.role === 'care_manager', refetchInterval: 20000 })
}
