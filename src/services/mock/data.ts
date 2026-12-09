import type {
  ApprovalFeedItem,
  AuditEntry,
  CalibrationPoint,
  DatasetSummary,
  EvidencePoint,
  EvidenceReport,
  HomeStats,
  MappingField,
  Member,
  MemberDetail,
  MemberNote,
  PipelineState,
  Reason,
  StatCardData,
  Tier,
  ValidationCheck,
} from '@/types/domain'

export const SAMPLE_NOTICE = 'Sample data, not real results'

export const CARE_MANAGERS = ['D. Ward', 'P. Nkemelu', 'S. Alvarez'] as const

/* ------------------------------------------------------------------ */
/* Reasons library (all weights are sample data)                       */
/* ------------------------------------------------------------------ */

export const REASONS: Record<string, Reason> = {
  ed2: {
    id: 'ed2',
    label: 'Two ED visits in 90 days',
    direction: 'raises',
    weight: 0.22,
    detail: 'Utilisation spike — strongest signal in this profile.',
  },
  recent_discharge: {
    id: 'recent_discharge',
    label: 'Hospital discharge in last 30 days',
    direction: 'raises',
    weight: 0.2,
    detail: 'Transitional-care window with elevated readmission risk.',
  },
  hf: {
    id: 'hf',
    label: 'Heart failure diagnosis on problem list',
    direction: 'raises',
    weight: 0.18,
    detail: 'Chronic condition associated with higher admission rates.',
  },
  hba1c: {
    id: 'hba1c',
    label: 'HbA1c trend rising',
    direction: 'raises',
    weight: 0.16,
    detail: 'Three readings above target in the last six months.',
  },
  statin_gap: {
    id: 'statin_gap',
    label: '21-day statin refill gap',
    direction: 'raises',
    weight: 0.12,
    detail: 'Pharmacy claims show a missed refill window.',
  },
  polypharmacy: {
    id: 'polypharmacy',
    label: 'Nine or more active medications',
    direction: 'raises',
    weight: 0.11,
    detail: 'Polypharmacy flag from the medication reconciliation step.',
  },
  no_pcp: {
    id: 'no_pcp',
    label: 'No primary-care visit in 12 months',
    direction: 'raises',
    weight: 0.1,
    detail: 'Care gap — no recorded PCP contact this year.',
  },
  falls: {
    id: 'falls',
    label: 'Fall reported in intake form',
    direction: 'raises',
    weight: 0.13,
    detail: 'Self-reported fall at home in the last quarter.',
  },
  statin_ok: {
    id: 'statin_ok',
    label: 'Statin filled on schedule',
    direction: 'lowers',
    weight: 0.1,
    detail: 'Adherent refill pattern over the trailing 180 days.',
  },
  awv: {
    id: 'awv',
    label: 'Annual wellness visit completed',
    direction: 'lowers',
    weight: 0.08,
    detail: 'Preventive visit recorded two months ago.',
  },
  cm_contact: {
    id: 'cm_contact',
    label: 'Care-manager contact this month',
    direction: 'lowers',
    weight: 0.09,
    detail: 'Outreach call completed with care plan updated.',
  },
  bp_ok: {
    id: 'bp_ok',
    label: 'Blood pressure readings at target',
    direction: 'lowers',
    weight: 0.07,
    detail: 'Home readings within target range for eight weeks.',
  },
  flu_shot: {
    id: 'flu_shot',
    label: 'Flu vaccination current',
    direction: 'lowers',
    weight: 0.05,
    detail: 'Vaccination recorded this season.',
  },
}

/* ------------------------------------------------------------------ */
/* Members (all values are sample data)                                */
/* ------------------------------------------------------------------ */

interface MemberSeed {
  id: string
  ageBand: string
  riskScore: number
  reasonIds: string[]
  lastReviewedAt: string | null
  assignedTo: string | null
  summary: string
  visitCount90d: number
  chronicCount: number
}

const MEMBER_SEEDS: MemberSeed[] = [
  {
    id: 'MBR-1042',
    ageBand: '65–74',
    riskScore: 78,
    reasonIds: ['ed2', 'hba1c', 'statin_gap', 'statin_ok', 'cm_contact'],
    lastReviewedAt: null,
    assignedTo: 'D. Ward',
    summary:
      'Two emergency-department visits and a rising HbA1c trend dominate this profile. Refill gaps suggest medication routines are slipping between visits. A completed care-manager call is the main protective signal; the team may consider a medication review and a scheduled follow-up.',
    visitCount90d: 2,
    chronicCount: 4,
  },
  {
    id: 'MBR-1077',
    ageBand: '75–84',
    riskScore: 74,
    reasonIds: ['recent_discharge', 'hf', 'polypharmacy', 'statin_ok', 'bp_ok'],
    lastReviewedAt: '2026-11-30',
    assignedTo: 'P. Nkemelu',
    summary:
      'A hospital discharge within the last 30 days sits on top of a heart-failure diagnosis and a long medication list. Blood-pressure control and statin adherence are stable, which lowers the score. This is a transitional-care window the team usually works first.',
    visitCount90d: 1,
    chronicCount: 5,
  },
  {
    id: 'MBR-1103',
    ageBand: '65–74',
    riskScore: 71,
    reasonIds: ['ed2', 'falls', 'no_pcp', 'awv', 'flu_shot'],
    lastReviewedAt: null,
    assignedTo: null,
    summary:
      'Two ED visits and a reported fall combine with a full year without primary-care contact. The completed wellness visit and current vaccination are mild protective factors. An in-home safety check and a PCP referral are common next steps for this pattern.',
    visitCount90d: 2,
    chronicCount: 3,
  },
  {
    id: 'MBR-0918',
    ageBand: '75–84',
    riskScore: 67,
    reasonIds: ['hf', 'statin_gap', 'no_pcp', 'cm_contact'],
    lastReviewedAt: '2026-11-26',
    assignedTo: 'S. Alvarez',
    summary:
      'Heart failure with a recent refill gap and no primary-care visit this year. A care-manager contact this month is already in place. The pattern points to monitoring adherence between cardiology visits.',
    visitCount90d: 0,
    chronicCount: 4,
  },
  {
    id: 'MBR-1066',
    ageBand: '55–64',
    riskScore: 58,
    reasonIds: ['hba1c', 'polypharmacy', 'statin_ok', 'bp_ok'],
    lastReviewedAt: null,
    assignedTo: 'D. Ward',
    summary:
      'Rising HbA1c with a growing medication list, offset by good refill and blood-pressure patterns. A diabetes-education referral is the usual lever for this profile.',
    visitCount90d: 0,
    chronicCount: 3,
  },
  {
    id: 'MBR-0954',
    ageBand: '65–74',
    riskScore: 53,
    reasonIds: ['falls', 'no_pcp', 'awv', 'flu_shot'],
    lastReviewedAt: '2026-12-01',
    assignedTo: 'P. Nkemelu',
    summary:
      'One reported fall and a lapsed primary-care relationship. Preventive care is otherwise current. A home-safety conversation is a typical first step.',
    visitCount90d: 1,
    chronicCount: 2,
  },
  {
    id: 'MBR-1121',
    ageBand: '55–64',
    riskScore: 49,
    reasonIds: ['statin_gap', 'hba1c', 'statin_ok', 'cm_contact'],
    lastReviewedAt: null,
    assignedTo: null,
    summary:
      'A single refill gap with early signs of metabolic drift. Prior adherence is strong, so this reads as a short interruption rather than a pattern.',
    visitCount90d: 0,
    chronicCount: 2,
  },
  {
    id: 'MBR-0877',
    ageBand: '45–54',
    riskScore: 44,
    reasonIds: ['no_pcp', 'hba1c', 'awv'],
    lastReviewedAt: '2026-11-18',
    assignedTo: 'S. Alvarez',
    summary:
      'No primary-care contact this year and a mildly rising HbA1c. Most protective signals are neutral. A re-engagement call fits this profile.',
    visitCount90d: 0,
    chronicCount: 1,
  },
  {
    id: 'MBR-1019',
    ageBand: '65–74',
    riskScore: 41,
    reasonIds: ['polypharmacy', 'statin_ok', 'bp_ok', 'flu_shot'],
    lastReviewedAt: null,
    assignedTo: 'D. Ward',
    summary:
      'A long medication list is the only raising signal; adherence and readings are stable. An annual medication review keeps this on track.',
    visitCount90d: 0,
    chronicCount: 3,
  },
  {
    id: 'MBR-0933',
    ageBand: '45–54',
    riskScore: 31,
    reasonIds: ['statin_ok', 'awv', 'bp_ok', 'flu_shot'],
    lastReviewedAt: '2026-11-21',
    assignedTo: null,
    summary:
      'Protective signals across the board: adherence, preventive visits and readings at target. Routine monitoring is sufficient for this profile.',
    visitCount90d: 0,
    chronicCount: 1,
  },
  {
    id: 'MBR-1145',
    ageBand: '35–44',
    riskScore: 24,
    reasonIds: ['awv', 'flu_shot', 'bp_ok'],
    lastReviewedAt: null,
    assignedTo: null,
    summary:
      'Stable preventive-care pattern with no raising signals in the current window. No outreach action suggested by the model.',
    visitCount90d: 0,
    chronicCount: 0,
  },
  {
    id: 'MBR-0809',
    ageBand: '35–44',
    riskScore: 17,
    reasonIds: ['flu_shot', 'awv'],
    lastReviewedAt: '2026-10-29',
    assignedTo: null,
    summary:
      'Low utilisation and current preventive care. The model sees no near-term admission signal in this profile.',
    visitCount90d: 0,
    chronicCount: 0,
  },
]

const SPARKS = [
  [62, 64, 61, 66, 70, 72, 75, 78],
  [70, 72, 73, 71, 74, 76, 75, 74],
  [60, 63, 65, 68, 66, 69, 70, 71],
  [58, 60, 61, 63, 62, 65, 66, 67],
  [50, 52, 54, 53, 56, 57, 56, 58],
  [44, 46, 48, 50, 49, 51, 52, 53],
  [42, 44, 43, 45, 46, 48, 48, 49],
  [38, 40, 41, 42, 43, 44, 43, 44],
  [36, 38, 39, 40, 40, 41, 41, 41],
  [28, 29, 30, 30, 31, 31, 31, 31],
  [20, 21, 22, 22, 23, 23, 24, 24],
  [14, 15, 15, 16, 16, 17, 17, 17],
]

export function tierFor(score: number): Tier {
  if (score >= 65) return 'high'
  if (score >= 40) return 'medium'
  return 'lower'
}

const seedMembers = (): Member[] =>
  MEMBER_SEEDS.map((seed, i) => ({
    id: seed.id,
    ageBand: seed.ageBand,
    tier: tierFor(seed.riskScore),
    riskScore: seed.riskScore,
    scoreTrend: SPARKS[i % SPARKS.length],
    reasonIds: seed.reasonIds,
    lastReviewedAt: seed.lastReviewedAt,
    assignedTo: seed.assignedTo,
    summary: seed.summary,
    visitCount90d: seed.visitCount90d,
    chronicCount: seed.chronicCount,
  }))

/* ------------------------------------------------------------------ */
/* Mapping fields                                                      */
/* ------------------------------------------------------------------ */

const seedMapping = (): MappingField[] => [
  { id: 'map-member-id', source: 'member_id', target: 'Member identifier', description: 'Primary key used to join claims and clinical extracts.', confidence: 0.99, required: true, approved: true },
  { id: 'map-dob', source: 'dob', target: 'Date of birth', description: 'Used to derive the age band shown to care teams.', confidence: 0.97, required: true, approved: true },
  { id: 'map-admit-date', source: 'admit_date', target: 'Admission date', description: 'Anchors the 12-month event window.', confidence: 0.95, required: true, approved: false },
  { id: 'map-dx-code', source: 'dx_code', target: 'Diagnosis code (ICD-10)', description: 'Feeds chronic-condition flags.', confidence: 0.91, required: true, approved: false },
  { id: 'map-ed-visits', source: 'ed_visits_90d', target: 'ED visits, trailing 90 days', description: 'Utilisation signal for the raising reasons list.', confidence: 0.88, required: true, approved: false },
  { id: 'map-hba1c', source: 'hba1c_last', target: 'Most recent HbA1c', description: 'Metabolic trend signal.', confidence: 0.84, required: true, approved: true },
  { id: 'map-statin-gap', source: 'fill_gaps_statin', target: 'Statin refill gaps', description: 'Adherence signal from pharmacy claims.', confidence: 0.79, required: true, approved: false },
  { id: 'map-bp', source: 'bp_last', target: 'Most recent blood pressure', description: 'Protective signal when readings are at target.', confidence: 0.81, required: true, approved: true },
  { id: 'map-pcp-visits', source: 'pcp_visits_12m', target: 'PCP visits, trailing 12 months', description: 'Care-gap signal.', confidence: 0.92, required: true, approved: true },
  { id: 'map-language', source: 'language_pref', target: 'Preferred language', description: 'Optional — used to route outreach materials.', confidence: 0.64, required: false, approved: false },
  { id: 'map-transport', source: 'transport_flags', target: 'Transportation barrier flag', description: 'Optional — informs visit vs phone channel.', confidence: 0.58, required: false, approved: false },
  { id: 'map-claims-ver', source: 'claims_version', target: 'Claims extract version', description: 'Lineage only; never used as a model feature.', confidence: 0.99, required: false, approved: true },
]

/* ------------------------------------------------------------------ */
/* Pipeline, audit, evidence                                           */
/* ------------------------------------------------------------------ */

const seedPipeline = (): PipelineState => ({
  steps: [
    { id: 'step-upload', label: 'Upload', status: 'done', caption: 'Dataset claims_v2026-11 validated' },
    { id: 'step-map', label: 'Map and approve', status: 'active', caption: '5 of 8 required fields approved' },
    { id: 'step-score', label: 'Score and explain', status: 'upcoming', caption: 'Runs after mapping approval' },
    { id: 'step-work', label: 'Work the list', status: 'upcoming', caption: 'Outreach queue opens for care managers' },
  ],
  updatedAt: '2026-12-04T09:20:00',
})

const seedAudit = (): AuditEntry[] => [
  { id: 'AUD-009', action: 'worklist', title: 'Member marked reviewed', actor: 'P. Nkemelu', actorRole: 'care_manager', at: '2026-12-01T14:05:00', detail: 'MBR-0954 reviewed in the worklist drawer.' },
  { id: 'AUD-008', action: 'outreach', title: 'Outreach assigned', actor: 'D. Ward', actorRole: 'care_manager', at: '2026-11-30T10:12:00', detail: 'MBR-1077 assigned for a phone follow-up.' },
  { id: 'AUD-007', action: 'mapping', title: 'Field mapping approved', actor: 'R. Osei', actorRole: 'data_engineer', at: '2026-11-26T09:14:00', detail: 'pcp_visits_12m → PCP visits, trailing 12 months.' },
  { id: 'AUD-006', action: 'mapping', title: 'Field mapping approved', actor: 'R. Osei', actorRole: 'data_engineer', at: '2026-11-26T09:12:00', detail: 'bp_last → Most recent blood pressure.' },
  { id: 'AUD-005', action: 'dataset', title: 'Dataset validated', actor: 'System', actorRole: 'data_engineer', at: '2026-11-24T08:00:00', detail: 'claims_v2026-11 passed all validation checks (1,248 rows).' },
  { id: 'AUD-004', action: 'model', title: 'Model version published', actor: 'System', actorRole: 'data_engineer', at: '2026-11-20T17:30:00', detail: 'risklens-risk-v0.9 published to the pilot cohort. Sample deployment.' },
  { id: 'AUD-003', action: 'worklist', title: 'Member marked reviewed', actor: 'S. Alvarez', actorRole: 'care_manager', at: '2026-11-21T11:48:00', detail: 'MBR-0933 reviewed.' },
  { id: 'AUD-002', action: 'mapping', title: 'Field mapping approved', actor: 'R. Osei', actorRole: 'data_engineer', at: '2026-11-26T09:11:00', detail: 'hba1c_last → Most recent HbA1c.' },
  { id: 'AUD-001', action: 'dataset', title: 'Dataset uploaded', actor: 'R. Osei', actorRole: 'data_engineer', at: '2026-11-24T07:52:00', detail: 'claims_v2026-11 uploaded by the data engineer on duty.' },
]

const caughtCurve: EvidencePoint[] = [
  { n: 320, model: 34, baseline: 13 },
  { n: 640, model: 58, baseline: 26 },
  { n: 960, model: 74, baseline: 38 },
  { n: 1280, model: 86, baseline: 51 },
  { n: 1600, model: 96, baseline: 64 },
  { n: 1920, model: 104, baseline: 77 },
  { n: 2240, model: 110, baseline: 90 },
  { n: 2560, model: 115, baseline: 102 },
  { n: 2880, model: 119, baseline: 115 },
  { n: 3200, model: 128, baseline: 128 },
]

const calibration: CalibrationPoint[] = [
  { quintile: 'Q1 (lowest)', predicted: 2.1, observed: 2.4 },
  { quintile: 'Q2', predicted: 4.3, observed: 4.0 },
  { quintile: 'Q3', predicted: 6.8, observed: 7.1 },
  { quintile: 'Q4', predicted: 9.5, observed: 9.1 },
  { quintile: 'Q5 (highest)', predicted: 14.2, observed: 14.9 },
]

const evidenceStats: StatCardData[] = [
  { id: 'ev-auc', label: 'Model discrimination (AUC)', value: 0.78, decimals: 2, trendCaption: '12-month pilot window', spark: [0.71, 0.72, 0.73, 0.74, 0.75, 0.76, 0.77, 0.78] },
  { id: 'ev-caught', label: 'Events caught in top 5%', value: 46, trendCaption: 'of 128 events (sample)', spark: [12, 18, 24, 30, 35, 39, 43, 46] },
  { id: 'ev-cal', label: 'Mean calibration gap', value: 0.03, decimals: 2, trendCaption: 'predicted vs observed', spark: [0.06, 0.055, 0.05, 0.045, 0.04, 0.036, 0.033, 0.03] },
  { id: 'ev-n', label: 'Members in pilot cohort', value: 3200, trendCaption: 'continuous eligibility', spark: [400, 800, 1200, 1600, 2000, 2400, 2800, 3200] },
]

const seedEvidence = (): EvidenceReport => ({
  stats: evidenceStats,
  caughtCurve,
  calibration,
  pilotN: 1600,
  eventsTotal: 128,
  measuredNote: [
    'Cohort: 3,200 members with continuous eligibility for the full 12-month window. All figures on this page are sample data, not real results.',
    'Events: hospital admissions counted in the 12 months after the scoring date. The model line shows events caught when the team works the top-N members by score; the dashed baseline shows what random selection of the same size would catch.',
    'Calibration: members split into fifths by predicted risk; predicted versus observed admissions per 100 members are compared in each fifth.',
    'Limits: a single retrospective window, one cohort, no subgroup analysis yet. These results are designed to be reproduced in a pilot before any operational claim.',
  ],
})

export { seedEvidence }

/* ------------------------------------------------------------------ */
/* Mutable state                                                       */
/* ------------------------------------------------------------------ */

export interface MockState {
  members: Member[]
  notes: Record<string, MemberNote[]>
  outreach: Record<string, { owner: string; dueDate: string; channel: 'phone' | 'visit' } | null>
  mapping: MappingField[]
  pipeline: PipelineState
  audit: AuditEntry[]
  capacity: number
  dataset: DatasetSummary | null
}

export const state: MockState = {
  members: seedMembers(),
  notes: {
    'MBR-1042': [
      { id: 'note-1', author: 'D. Ward', createdAt: '2026-11-28T15:30:00', body: 'Called about the refill gap — member says the pharmacy changed locations. Follow up after the holiday week.' },
    ],
    'MBR-1077': [
      { id: 'note-2', author: 'P. Nkemelu', createdAt: '2026-11-30T10:10:00', body: 'Discharge paperwork received. Family is helping with medications; scheduled the follow-up call.' },
    ],
  },
  outreach: {
    'MBR-1077': { owner: 'P. Nkemelu', dueDate: '2026-12-12', channel: 'phone' },
  },
  mapping: seedMapping(),
  pipeline: seedPipeline(),
  audit: seedAudit(),
  capacity: 12,
  dataset: { id: 'DS-2026-11', name: 'claims_v2026-11', rows: 1248, sizeKb: 1840, uploadedAt: '2026-11-24T07:52:00' },
}

export function approvalsFeed(): ApprovalFeedItem[] {
  return state.mapping
    .filter((f) => f.approved)
    .slice(0, 4)
    .map((f) => ({
      id: f.id,
      label: `${f.source} → ${f.target}`,
      actor: 'R. Osei (data engineer)',
      at: '2026-11-26 09:14',
    }))
}

export function homeStats(): HomeStats {
  const highDue = state.members.filter((m) => m.tier === 'high' && !m.lastReviewedAt).length
  return {
    stats: [
      { id: 'st-members', label: 'Members scored', value: 3200, trendCaption: '+120 this week', spark: [2600, 2700, 2800, 2900, 2980, 3060, 3120, 3200] },
      { id: 'st-high', label: 'High tier today', value: 214, trendCaption: '+6 vs last week', spark: [196, 199, 203, 205, 208, 210, 212, 214] },
      { id: 'st-due', label: 'Outreach due', value: 38, trendCaption: '5 new today', spark: [44, 42, 41, 40, 39, 38, 38, 38] },
      { id: 'st-caught', label: 'Events caught (top 5%)', value: 46, trendCaption: 'of 128 events, sample', spark: [12, 18, 24, 30, 35, 39, 43, 46] },
    ],
    worklistPreview: [...state.members]
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 5),
    focusMemberId: 'MBR-1042',
    approvals: approvalsFeed(),
    capacity: { value: state.capacity, due: highDue, unit: 'visits / week' },
  }
}

export function validationChecks(rows: number): ValidationCheck[] {
  return [
    { id: 'chk-readable', label: 'File readable as CSV', passed: true, detail: 'Delimiter and encoding detected.' },
    { id: 'chk-headers', label: 'Column headers found', passed: true, detail: 'Headers matched the expected model fields.' },
    { id: 'chk-rows', label: 'Row count parsed', passed: true, detail: `${rows.toLocaleString('en-US')} rows read.` },
    { id: 'chk-dates', label: 'Dates parse cleanly', passed: true, detail: 'admit_date, dob — no invalid values.' },
    { id: 'chk-dupes', label: 'No duplicate member IDs', passed: true, detail: 'Primary key is unique across rows.' },
    { id: 'chk-required', label: 'Required fields present', passed: true, detail: '8 required mapping sources found.' },
  ]
}
