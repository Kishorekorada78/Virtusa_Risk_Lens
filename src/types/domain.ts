export type Role = 'care_manager' | 'data_engineer'
export type Tier = 'high' | 'medium' | 'lower'
export type ReasonDirection = 'raises' | 'lowers'

export interface Reason {
  id: string
  label: string
  direction: ReasonDirection
  /** Relative contribution weight (0–1), sample data. */
  weight: number
  detail: string
}

export interface Member {
  id: string
  ageBand: string
  tier: Tier
  /** Model risk score 0–100, sample data. */
  riskScore: number
  scoreTrend: number[]
  reasonIds: string[]
  lastReviewedAt: string | null
  assignedTo: string | null
  summary: string
  visitCount90d: number
  chronicCount: number
}

export interface MemberNote {
  id: string
  author: string
  createdAt: string
  body: string
}

export interface OutreachPlan {
  owner: string
  dueDate: string
  channel: 'phone' | 'visit'
}

export interface MemberDetail extends Member {
  reasons: Reason[]
  notes: MemberNote[]
  outreach: OutreachPlan | null
}

export interface DatasetSummary {
  id: string
  name: string
  rows: number
  sizeKb: number
  uploadedAt: string
}

export interface ValidationCheck {
  id: string
  label: string
  passed: boolean
  detail: string
}

export interface MappingField {
  id: string
  source: string
  target: string
  description: string
  confidence: number
  required: boolean
  approved: boolean
}

export interface MappingProgress {
  approvedRequired: number
  totalRequired: number
  allApproved: boolean
}

export interface PipelineStep {
  id: string
  label: string
  status: 'done' | 'active' | 'upcoming'
  caption: string
}

export interface PipelineState {
  steps: PipelineStep[]
  updatedAt: string
}

export interface StatCardData {
  id: string
  label: string
  value: number
  decimals?: number
  trendCaption: string
  spark: number[]
}

export interface EvidencePoint {
  /** Members worked (N) */
  n: number
  model: number
  baseline: number
}

export interface CalibrationPoint {
  quintile: string
  predicted: number
  observed: number
}

export interface EvidenceReport {
  stats: StatCardData[]
  caughtCurve: EvidencePoint[]
  calibration: CalibrationPoint[]
  pilotN: number
  eventsTotal: number
  measuredNote: string[]
}

export type AuditAction = 'dataset' | 'mapping' | 'worklist' | 'outreach' | 'model'

export interface AuditEntry {
  id: string
  action: AuditAction
  title: string
  actor: string
  actorRole: Role
  at: string
  detail: string
}

export interface ApprovalFeedItem {
  id: string
  label: string
  actor: string
  at: string
}

export interface HomeStats {
  stats: StatCardData[]
  worklistPreview: Member[]
  focusMemberId: string
  approvals: ApprovalFeedItem[]
  capacity: { value: number; due: number; unit: string }
}

export type WorklistStatusFilter = 'all' | 'new' | 'reviewed' | 'outreach'

export interface WorklistQuery {
  tier?: Tier | 'all'
  status?: WorklistStatusFilter
  q?: string
  sort?: 'score' | 'tier' | 'recent'
  page: number
  pageSize: number
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageCount: number
}

export interface SessionUser {
  name: string
  email: string
  role: Role
  org?: string
}
