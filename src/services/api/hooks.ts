import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { OutreachPlan, WorklistQuery } from '@/types/domain'

export const qk = {
  home: ['home'] as const,
  pipeline: ['pipeline'] as const,
  members: (query: WorklistQuery) => ['members', query] as const,
  member: (id: string) => ['member', id] as const,
  mapping: ['mapping'] as const,
  evidence: ['evidence'] as const,
  audit: ['audit'] as const,
  capacity: ['capacity'] as const,
}

export function useHomeStats() {
  return useQuery({ queryKey: qk.home, queryFn: () => api.getHomeStats(), staleTime: 30_000 })
}

export function usePipeline() {
  return useQuery({ queryKey: qk.pipeline, queryFn: () => api.getPipeline(), staleTime: 30_000 })
}

export function useWorklist(query: WorklistQuery) {
  return useQuery({
    queryKey: qk.members(query),
    queryFn: () => api.listMembers(query),
    placeholderData: (prev) => prev,
  })
}

export function useMember(id: string | undefined) {
  return useQuery({
    queryKey: qk.member(id ?? ''),
    queryFn: () => api.getMember(id!),
    enabled: !!id,
  })
}

export function useMapping() {
  return useQuery({ queryKey: qk.mapping, queryFn: () => api.getMapping(), staleTime: 15_000 })
}

export function useEvidence() {
  return useQuery({ queryKey: qk.evidence, queryFn: () => api.getEvidence(), staleTime: 60_000 })
}

export function useAudit() {
  return useQuery({ queryKey: qk.audit, queryFn: () => api.listAudit(), staleTime: 30_000 })
}

function useRefresh() {
  const qc = useQueryClient()
  return (keys: readonly (readonly unknown[])[]) => keys.forEach((key) => qc.invalidateQueries({ queryKey: key }))
}

export function useMarkReviewed() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api.markReviewed(id),
    onSuccess: (_data, id) =>
      refresh([qk.member(id), ['members'], qk.home, qk.audit]),
  })
}

export function useAssignOutreach() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: OutreachPlan }) => api.assignOutreach(id, plan),
    onSuccess: (_data, vars) => refresh([qk.member(vars.id), qk.audit]),
  })
}

export function useAddNote() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => api.addNote(id, body),
    onSuccess: (_data, vars) => refresh([qk.member(vars.id), qk.audit]),
  })
}

export function useApproveField() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ fieldId, approved }: { fieldId: string; approved: boolean }) =>
      api.approveMappingField(fieldId, approved),
    onSuccess: () => refresh([qk.mapping, qk.pipeline, qk.audit]),
  })
}

export function useApproveMapping() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: () => api.approveMapping(),
    onSuccess: () => refresh([qk.pipeline, qk.mapping, qk.audit]),
  })
}

export function useCreateDataset() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (meta: { name: string; rows: number; sizeKb: number }) => api.createDataset(meta),
    onSuccess: () => refresh([qk.pipeline, qk.audit]),
  })
}

export function useValidateDataset() {
  return useMutation({
    mutationFn: (meta: { name: string; rows: number }) => api.validateDataset(meta),
  })
}

export function useSetCapacity() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (value: number) => api.setCapacity(value),
    onSuccess: () => refresh([qk.home]),
  })
}
