import type { RiskLensApi } from '@/services/api/client'
import {
  SAMPLE_NOTICE,
  REASONS,
  state,
  validationChecks,
} from '@/services/mock/data'
import type {
  DatasetSummary,
  MappingProgress,
  MemberDetail,
  OutreachPlan,
  Paged,
  PipelineState,
  WorklistQuery,
} from '@/types/domain'

/** Fake network latency: 400–700 ms so skeletons are visible. */
const delay = (min = 400, max = 700) =>
  new Promise<void>((resolve) => setTimeout(resolve, min + Math.random() * (max - min)))

const now = () => new Date().toISOString()

function logAudit(entry: {
  action: 'dataset' | 'mapping' | 'worklist' | 'outreach' | 'model'
  title: string
  actor: string
  actorRole: 'care_manager' | 'data_engineer'
  detail: string
}) {
  const next = state.audit.length + 1
  state.audit.unshift({
    id: `AUD-${String(next).padStart(3, '0')}-${now().slice(0, 10)}`,
    action: entry.action,
    title: entry.title,
    actor: entry.actor,
    actorRole: entry.actorRole,
    at: now(),
    detail: entry.detail,
  })
}

function toDetail(id: string): MemberDetail {
  const member = state.members.find((m) => m.id === id)
  if (!member) throw new Error(`Member ${id} not found`)
  return {
    ...member,
    reasons: member.reasonIds.map((rid) => REASONS[rid]).filter(Boolean),
    notes: state.notes[id] ?? [],
    outreach: state.outreach[id] ?? null,
  }
}

function mappingProgress(): MappingProgress {
  const required = state.mapping.filter((f) => f.required)
  const approvedRequired = required.filter((f) => f.approved).length
  return {
    approvedRequired,
    totalRequired: required.length,
    allApproved: approvedRequired === required.length,
  }
}

function refreshPipelineMappingCaption() {
  const p = mappingProgress()
  const step = state.pipeline.steps.find((s) => s.id === 'step-map')
  if (step) step.caption = `${p.approvedRequired} of ${p.totalRequired} required fields approved`
}

export const mockApi: RiskLensApi = {
  async getHomeStats() {
    await delay(350, 600)
    const { homeStats } = await import('@/services/mock/data')
    return homeStats()
  },

  async getPipeline() {
    await delay(300, 550)
    return structuredClone(state.pipeline)
  },

  async listMembers(query: WorklistQuery): Promise<Paged<MemberDetail>> {
    await delay(400, 700)
    let items = state.members.map((m) => m.id)
    if (query.tier && query.tier !== 'all') {
      const tier = query.tier
      items = items.filter((id) => state.members.find((m) => m.id === id)?.tier === tier)
    }
    if (query.status && query.status !== 'all') {
      const statusFilter = query.status
      items = items.filter((id) => {
        const m = state.members.find((x) => x.id === id)
        const hasOutreach = !!state.outreach[id]
        const reviewed = !!m?.lastReviewedAt
        if (statusFilter === 'outreach') return hasOutreach
        if (statusFilter === 'reviewed') return !hasOutreach && reviewed
        return !hasOutreach && !reviewed
      })
    }
    if (query.q) {
      const q = query.q.toLowerCase()
      items = items.filter((id) => id.toLowerCase().includes(q))
    }
    const byId = (id: string) => state.members.find((m) => m.id === id)!
    if (query.sort === 'tier') {
      const order = { high: 0, medium: 1, lower: 2 } as const
      items.sort((a, b) => order[byId(a).tier] - order[byId(b).tier] || byId(b).riskScore - byId(a).riskScore)
    } else if (query.sort === 'recent') {
      items.sort((a, b) => (byId(b).lastReviewedAt ?? '') .localeCompare(byId(a).lastReviewedAt ?? ''))
    } else {
      items.sort((a, b) => byId(b).riskScore - byId(a).riskScore)
    }
    const pageSize = query.pageSize
    const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
    const page = Math.min(query.page, pageCount)
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize).map(toDetail),
      total: items.length,
      page,
      pageCount,
    }
  },

  async getMember(id: string) {
    await delay(400, 700)
    return toDetail(id)
  },

  async markReviewed(id: string) {
    await delay(250, 450)
    const member = state.members.find((m) => m.id === id)
    if (!member) throw new Error(`Member ${id} not found`)
    member.lastReviewedAt = now()
    logAudit({
      action: 'worklist',
      title: 'Member marked reviewed',
      actor: 'You (this session)',
      actorRole: 'care_manager',
      detail: `${id} marked reviewed in ${SAMPLE_NOTICE.toLowerCase()} mode.`,
    })
    return toDetail(id)
  },

  async assignOutreach(id: string, plan: OutreachPlan) {
    await delay(250, 450)
    if (!state.members.find((m) => m.id === id)) throw new Error(`Member ${id} not found`)
    state.outreach[id] = plan
    logAudit({
      action: 'outreach',
      title: 'Outreach assigned',
      actor: 'You (this session)',
      actorRole: 'care_manager',
      detail: `${id} assigned to ${plan.owner} for a ${plan.channel} follow-up.`,
    })
    return toDetail(id)
  },

  async addNote(id: string, body: string) {
    await delay(250, 450)
    const notes = state.notes[id] ?? []
    notes.unshift({ id: `note-${now()}`, author: 'You (this session)', createdAt: now(), body })
    state.notes[id] = notes
    return toDetail(id)
  },

  async getMapping() {
    await delay(400, 700)
    return { fields: structuredClone(state.mapping), progress: mappingProgress() }
  },

  async approveMappingField(fieldId: string, approved: boolean) {
    await delay(250, 450)
    const field = state.mapping.find((f) => f.id === fieldId)
    if (!field) throw new Error(`Mapping field ${fieldId} not found`)
    field.approved = approved
    refreshPipelineMappingCaption()
    if (approved) {
      logAudit({
        action: 'mapping',
        title: 'Field mapping approved',
        actor: 'You (this session)',
        actorRole: 'data_engineer',
        detail: `${field.source} → ${field.target}.`,
      })
    }
    return { fields: structuredClone(state.mapping), progress: mappingProgress() }
  },

  async approveMapping(): Promise<PipelineState> {
    await delay(300, 550)
    const stepMap = state.pipeline.steps.find((s) => s.id === 'step-map')
    if (stepMap) stepMap.status = 'done'
    const stepScore = state.pipeline.steps.find((s) => s.id === 'step-score')
    if (stepScore) {
      stepScore.status = 'active'
      stepScore.caption = 'Scoring run started — sample run in progress'
    }
    state.pipeline.updatedAt = now()
    logAudit({
      action: 'mapping',
      title: 'Mapping approved for scoring',
      actor: 'You (this session)',
      actorRole: 'data_engineer',
      detail: 'All required fields approved; scoring run started.',
    })
    return structuredClone(state.pipeline)
  },

  async createDataset(meta): Promise<DatasetSummary> {
    await delay(500, 700)
    const dataset: DatasetSummary = {
      id: `DS-${now().slice(0, 10)}`,
      name: meta.name,
      rows: meta.rows,
      sizeKb: meta.sizeKb,
      uploadedAt: now(),
    }
    state.dataset = dataset
    logAudit({
      action: 'dataset',
      title: 'Dataset uploaded',
      actor: 'You (this session)',
      actorRole: 'data_engineer',
      detail: `${meta.name} — ${meta.rows.toLocaleString('en-US')} rows.`,
    })
    return dataset
  },

  async validateDataset(meta) {
    await delay(500, 700)
    return validationChecks(meta.rows)
  },

  async getEvidence() {
    await delay(400, 700)
    const { seedEvidence } = await import('@/services/mock/data')
    return seedEvidence()
  },

  async listAudit() {
    await delay(400, 700)
    return structuredClone(state.audit)
  },

  async setCapacity(value: number) {
    await delay(200, 400)
    state.capacity = value
    return state.capacity
  },
}
