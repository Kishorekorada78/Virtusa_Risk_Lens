import type {
  AuditEntry,
  DatasetSummary,
  DatasetUploadInput,
  DatasetUploadResult,
  DatasetValidationResult,
  EvidenceReport,
  HomeStats,
  MappingResponse,
  MemberDetail,
  OutreachPlan,
  Paged,
  PipelineState,
  WorklistQuery,
} from '@/types/domain'

/**
 * The contract the UI talks to. In `VITE_API_MODE=mock` (default) it runs
 * against the in-memory mock (`services/api/mock.ts`). In `VITE_API_MODE=http`
 * it runs against `HttpRiskLensApi` (`services/api/http.ts`) with no silent
 * fallback to mock data.
 *
 * REST mapping (Java Spring Boot backend under VITE_API_BASE_URL=/api):
 *   GET    /api/home                              -> getHomeStats()
 *   GET    /api/pipeline                          -> getPipeline()
 *   GET    /api/members?tier&status&q&sort&page&pageSize -> listMembers(query)
 *   GET    /api/members/{id}                      -> getMember(id)
 *   POST   /api/members/{id}/review               -> markReviewed(id)
 *   POST   /api/members/{id}/outreach             -> assignOutreach(id, plan)
 *   POST   /api/members/{id}/notes                -> addNote(id, body)
 *   GET    /api/care-managers                     -> listCareManagers()
 *   GET    /api/mapping                           -> getMapping()
 *   PATCH  /api/mapping/{fieldId}                 -> updateMappingField(fieldId, patch)
 *   POST   /api/mapping/{fieldId}/approve         -> approveMappingField(fieldId, approved)
 *   PATCH  /api/mapping/value-rules/{ruleId}      -> updateValueRule(ruleId, targetValue)
 *   POST   /api/mapping/approve                   -> approveMapping()
 *   POST   /api/datasets/validate  (FormData)     -> validateDataset(file)
 *   POST   /api/datasets           (FormData)     -> uploadDataset(input)
 *   GET    /api/datasets/current                  -> getCurrentDataset()
 *   GET    /api/evidence                          -> getEvidence()
 *   GET    /api/audit                             -> listAudit()
 *   PUT    /api/settings/capacity                 -> setCapacity(value)
 */
export interface RiskLensApi {
  getHomeStats(): Promise<HomeStats>
  getPipeline(): Promise<PipelineState>
  listMembers(query: WorklistQuery): Promise<Paged<MemberDetail>>
  getMember(id: string): Promise<MemberDetail>
  markReviewed(id: string): Promise<MemberDetail>
  assignOutreach(id: string, plan: OutreachPlan): Promise<MemberDetail>
  addNote(id: string, body: string): Promise<MemberDetail>
  listCareManagers(): Promise<string[]>
  getMapping(): Promise<MappingResponse>
  updateMappingField(fieldId: string, patch: { target?: string; approved?: boolean }): Promise<MappingResponse>
  approveMappingField(fieldId: string, approved: boolean): Promise<MappingResponse>
  updateValueRule(ruleId: string, targetValue: string): Promise<MappingResponse>
  approveMapping(): Promise<PipelineState>
  validateDataset(file: File): Promise<DatasetValidationResult>
  uploadDataset(input: DatasetUploadInput): Promise<DatasetUploadResult>
  getCurrentDataset(): Promise<DatasetSummary | null>
  getEvidence(): Promise<EvidenceReport>
  listAudit(): Promise<AuditEntry[]>
  setCapacity(value: number): Promise<number>
}

export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '')
