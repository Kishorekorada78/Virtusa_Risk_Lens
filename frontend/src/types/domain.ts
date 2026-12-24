export type Role = 'care_manager' | 'data_engineer'
export type Tier = 'high' | 'medium' | 'lower'
export type ReasonDirection = 'raises' | 'lowers'
export type DataSourceKind = 'sample' | 'production'

export interface ModelProvenance {
  modelName: string
  modelVersion: string
  predictionHorizon: string
  scoredAt: string | null
  cohortLabel?: string
  dataSource: DataSourceKind
}

export interface Reason {
  id: string
  label: string
  direction: ReasonDirection
  /** Relative contribution weight (0–1). */
  weight: number
  detail: string
}

export interface Member {
  reportedConditions?: string | null
  id: string
  ageBand: string
  tier: Tier
  /** Model risk score 0–100. */
  riskScore: number
  scoreTrend: number[]
  reasonIds: string[]
  /** Hydrated reason objects returned by API so UI does not look up mock tables. */
  reasons?: Reason[]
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
  rank?: number
  cohortTotal?: number
  predictionHorizon?: string
  modelVersion?: string
  dataSource?: DataSourceKind
}

export interface DatasetQualitySummary {
  rowCount: number
  columnCount: number
  missingCellPct: number
  duplicateMemberIds: number
  invalidDates: number
  dateRangeLabel?: string
  columnsDetected?: string[]
}

export interface DatasetSummary {
  id: string
  name: string
  rows: number
  sizeKb: number
  uploadedAt: string
  customer?: string
  description?: string
  effectiveDate?: string
  quality?: DatasetQualitySummary
  dataSource?: DataSourceKind
  status?: string
  validRows?: number
  quarantinedRows?: number
}

export interface ValidationCheck {
  id: string
  label: string
  passed: boolean
  detail: string
}

export interface ValidationIssue {
  rowNumber: number
  memberId?: string | null
  field: string
  code: string
  severity: 'error' | 'warning'
  message: string
}

export interface DatasetValidationResult {
  fileName: string
  sizeKb: number
  rows: number
  checks: ValidationCheck[]
  quality: DatasetQualitySummary
  allPassed: boolean
  dataSource?: DataSourceKind
  issues?: ValidationIssue[]
  issueCount?: number
}

export interface DatasetUploadInput {
  managerId: string
  file: File
  name: string
  customer?: string
  description?: string
  effectiveDate?: string
}

export interface DatasetUploadResult {
  dataset: DatasetSummary
  checks: ValidationCheck[]
  quality: DatasetQualitySummary
  dataSource?: DataSourceKind
  issuesCount?: number
}

export interface MappingField {
  id: string
  source: string
  target: string
  description: string
  confidence: number
  required: boolean
  approved: boolean
  targetOptions?: string[]
}

export interface MappingProgress {
  approvedRequired: number
  totalRequired: number
  allApproved: boolean
}

export interface ValueRule {
  id: string
  field: string
  sourceValue: string
  targetValue: string
  editable?: boolean
}

export interface MappingResponse {
  fields: MappingField[]
  progress: MappingProgress
  targetOptions?: string[]
  valueRules?: ValueRule[]
  dataset?: DatasetSummary | null
  dataSource?: DataSourceKind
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
  datasetName?: string
  dataSource?: DataSourceKind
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
  modelProvenance?: ModelProvenance
  dataSource?: DataSourceKind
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

export interface ModelComparisonSummary {
  modelPct: number
  baselinePct: number
  caption: string
}

export interface HomeStats {
  stats: StatCardData[]
  worklistPreview: Member[]
  focusMemberId: string
  approvals: ApprovalFeedItem[]
  capacity: { value: number; due: number; unit: string }
  modelComparison?: ModelComparisonSummary
  modelProvenance?: ModelProvenance
  dataSource?: DataSourceKind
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
