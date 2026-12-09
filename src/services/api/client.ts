import type {
  AuditEntry,
  DatasetSummary,
  EvidenceReport,
  HomeStats,
  MappingField,
  MappingProgress,
  MemberDetail,
  OutreachPlan,
  Paged,
  PipelineState,
  ValidationCheck,
  WorklistQuery,
} from '@/types/domain'

/**
 * The contract the UI talks to. Today it is implemented by the in-memory mock
 * (`services/api/mock.ts`). To move to the Java Spring Boot backend, implement
 * `HttpRiskLensApi` in `services/api/http.ts` with the same interface and swap
 * the export in `services/api/index.ts` — no page or hook code changes.
 *
 * Intended REST mapping:
 *   GET    /api/home                    -> getHomeStats()
 *   GET    /api/pipeline                -> getPipeline()
 *   GET    /api/members?tier&q&sort&page&pageSize -> listMembers(query)
 *   GET    /api/members/{id}            -> getMember(id)
 *   POST   /api/members/{id}/review     -> markReviewed(id)
 *   POST   /api/members/{id}/outreach   -> assignOutreach(id, plan)
 *   POST   /api/members/{id}/notes      -> addNote(id, body)
 *   GET    /api/mapping                 -> getMapping()
 *   POST   /api/mapping/{fieldId}/approve -> approveMappingField(fieldId, approved)
 *   POST   /api/mapping/approve         -> approveMapping()
 *   POST   /api/datasets                -> createDataset(meta) + validateDataset(...)
 *   GET    /api/evidence                -> getEvidence()
 *   GET    /api/audit                   -> listAudit()
 *   PUT    /api/settings/capacity       -> setCapacity(value)
 */
export interface RiskLensApi {
  getHomeStats(): Promise<HomeStats>
  getPipeline(): Promise<PipelineState>
  listMembers(query: WorklistQuery): Promise<Paged<MemberDetail>>
  getMember(id: string): Promise<MemberDetail>
  markReviewed(id: string): Promise<MemberDetail>
  assignOutreach(id: string, plan: OutreachPlan): Promise<MemberDetail>
  addNote(id: string, body: string): Promise<MemberDetail>
  getMapping(): Promise<{ fields: MappingField[]; progress: MappingProgress }>
  approveMappingField(fieldId: string, approved: boolean): Promise<{ fields: MappingField[]; progress: MappingProgress }>
  approveMapping(): Promise<PipelineState>
  createDataset(meta: { name: string; rows: number; sizeKb: number }): Promise<DatasetSummary>
  validateDataset(meta: { name: string; rows: number }): Promise<ValidationCheck[]>
  getEvidence(): Promise<EvidenceReport>
  listAudit(): Promise<AuditEntry[]>
  setCapacity(value: number): Promise<number>
}

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'
