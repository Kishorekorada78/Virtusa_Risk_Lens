import { WardSelect } from './WardSelect'
import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { getErrorMessage } from '@/components/common/QueryState'
import { http } from '@/services/api/http'
import { useSession } from '@/services/session'
import { clinicalFieldLabel, clinicalReasonLabel } from '@/lib/clinicalLanguage'

const FIELDS = ['member_id', 'age', 'number_inpatient', 'number_emergency', 'number_outpatient',
  'time_in_hospital', 'num_lab_procedures', 'num_medications', 'number_diagnoses', 'A1Cresult']
const MODELS = [
  { id: 'type1_diabetes', label: 'Type 1 diabetes' },
  { id: 'type2_diabetes', label: 'Type 2 or unspecified diabetes' },
  { id: 'hypertension', label: 'Hypertension with diabetes' },
]
type Preview = { headers: string[]; requiredFields: string[]; rowCount: number }
type Run = { id: string; modelId: string; modelVersion: string; rowCount: number; createdAt: string }
type Estimate = { id: string; memberRef: string; score: number; probability: number;
  factors: { label: string; direction: string }[]; reviewedAt: string | null }
type Detail = { run: Run; estimates: Estimate[] }
const surface = 'card-surface space-y-4 p-5 sm:p-7'
const control = 'h-11 w-full rounded-control border border-border bg-surface px-3 text-sm text-foreground'
const action = 'rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent disabled:opacity-50'

function formFor(file: File) { const form = new FormData(); form.append('file', file); return form }
function modelLabel(id: string) { return MODELS.find(item => item.id === id)?.label ?? id }

export function ResearchWorkflowPage() {
  const { user } = useSession()
  const engineer = user?.role === 'data_engineer'
  const client = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)
  const [managerId, setManagerId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [model, setModel] = useState(MODELS[0].id)
  const [confirmed, setConfirmed] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const runs = useQuery({ queryKey: ['research-runs'], queryFn: () => http.get<Run[]>('/research-workflow/runs') })
  const runId = selected ?? runs.data?.[0]?.id
  const detail = useQuery({ queryKey: ['research-detail', runId], enabled: !!runId,
    queryFn: () => http.get<Detail>(`/research-workflow/runs/${runId}`) })
  const inspect = useMutation({ mutationFn: (next: File) => http.post<Preview>('/research-workflow/preview', formFor(next)),
    onSuccess: result => {
      setPreview(result)
      setMapping(Object.fromEntries(result.requiredFields.map(field => [field,
        result.headers.find(header => header.toLowerCase() === field.toLowerCase()) ?? ''])))
    }, onError: err => setError(getErrorMessage(err, 'Could not inspect the CSV.')) })
  const score = useMutation({ mutationFn: () => {
    if (!file) throw new Error('Choose a CSV first.')
    const form = formFor(file)
    form.append('managerId', managerId)
    form.append('modelId', model); form.append('mapping', JSON.stringify(mapping)); form.append('confirmed', String(confirmed))
    return http.post<Run>('/research-workflow/runs', form)
  }, onSuccess: run => {
    setSelected(run.id); setSuccess('Research scores saved. The care team can now review this run.')
    setPreview(null); setFile(null); setConfirmed(false); setError('')
    setManagerId('')
    if (fileInput.current) fileInput.current.value = ''
    void client.invalidateQueries({ queryKey: ['research-runs'] })
  }, onError: err => setError(getErrorMessage(err, 'Scoring failed. Check the mapping and try again.')) })
  const review = useMutation({ mutationFn: (id: string) => http.post<void>(`/research-workflow/estimates/${id}/review`),
    onSuccess: () => { setError(''); void client.invalidateQueries({ queryKey: ['research-detail'] }) },
    onError: err => setError(getErrorMessage(err, 'Could not record review.')) })
  const reviewAll = useMutation({ mutationFn: (id: string) => http.post<{ reviewedCount: number }>(`/research-workflow/runs/${id}/review-all`),
    onSuccess: result => { setError(''); setSuccess(`${result.reviewedCount} waiting record${result.reviewedCount === 1 ? '' : 's'} marked as checked.`); void client.invalidateQueries({ queryKey: ['research-detail'] }) },
    onError: err => setError(getErrorMessage(err, 'Could not save the review.')) })
  const mapped = FIELDS.every(field => !!mapping[field]) && new Set(Object.values(mapping)).size === FIELDS.length

  function template() {
    const url = URL.createObjectURL(new Blob([FIELDS.join(',') + '\n'], { type: 'text/csv' }))
    const link = document.createElement('a'); link.href = url; link.download = 'risklens-research-template.csv'; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="mx-auto w-full max-w-5xl space-y-6">
    <PageHeader title="Research score review" description="Review scores for hospital return within 30 days after discharge, grouped by disease." sampleData={false} />
    <div className="card-surface p-4 text-sm text-muted-strong" role="note">
      Research practice only. These older models have not been checked enough for patient-care decisions. A score is not a diagnosis and does not start a follow-up call or visit.
    </div>
    {engineer && <section className={surface}>
      <h2 className="font-heading text-xl font-semibold">Upload a disease-group file</h2>
      <p className="text-sm text-muted">Add 1–250 hospital visit records with the ten required columns. Use a unique record code instead of a name or patient ID. Choose a sample file from the RiskLens CSV folder. Do not include names or other identifying details. The score is for research review, not patient-care decisions.</p>
      <button type="button" onClick={template} className="text-sm font-semibold text-accent hover:underline">Download example CSV layout</button>
      <label className="block text-sm font-semibold">Choose the patient group
        <select className={control + ' mt-2'} value={model} disabled={score.isPending} onChange={e => { setModel(e.target.value); setConfirmed(false) }}>
          {MODELS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <WardSelect value={managerId} change={id => { setManagerId(id); setConfirmed(false) }} />
      <label className="block text-sm font-semibold">Choose the CSV file
        <input ref={fileInput} type="file" accept=".csv,text/csv" disabled={inspect.isPending || score.isPending} className="mt-2 block text-sm"
          onChange={e => {
            const next = e.target.files?.[0] ?? null
            setFile(next); setPreview(null); setConfirmed(false); setError(''); setSuccess('')
            if (next) inspect.mutate(next)
          }} />
      </label>
      {inspect.isPending && <p role="status" className="text-sm text-muted">Checking file columns…</p>}
      {preview && <>
        <h3 className="font-semibold">Match file columns · {preview.rowCount} hospital records</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {preview.requiredFields.map(field => <label key={field} className="text-sm font-medium">{clinicalFieldLabel(field)}
            <select className={control + ' mt-1'} value={mapping[field] ?? ''} onChange={e => {
              setMapping(previous => ({ ...previous, [field]: e.target.value })); setConfirmed(false)
            }}><option value="">Choose a column</option>
              {preview.headers.map(header => <option key={header} value={header}>{clinicalFieldLabel(header)}</option>)}
            </select>
          </label>)}
        </div>
        <label className="flex items-start gap-2 text-sm text-muted-strong">
          <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
          I confirm these records belong to the selected disease group and the patients went home after their hospital stay.
        </label>
        <button type="button" className={action} disabled={!managerId || !mapped || !confirmed || score.isPending}
          onClick={() => { setError(''); score.mutate() }}>{score.isPending ? 'Calculating scores…' : 'Confirm columns and calculate scores'}</button>
      </>}
    </section>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {success && <p role="status" className="text-sm text-primary">{success}</p>}
    <section className={surface}>
      <h2 className="font-heading text-xl font-semibold">Saved disease-group scores</h2>
      {runs.isPending && <p role="status">Loading saved scores…</p>}
      {runs.isError && <p role="alert" className="text-danger">Could not load saved scores.</p>}
      {runs.data?.length === 0 && <div className="space-y-2 text-sm text-muted">
        <p>No saved disease-group scores for {user?.org || 'your organization'} yet.</p>
        <p>Scores saved by your organization’s Data Engineer can be reviewed here by Care Managers.</p>
        <button type="button" className="font-semibold text-accent hover:underline" disabled={runs.isFetching}
          onClick={() => void runs.refetch()}>{runs.isFetching ? 'Refreshing…' : 'Refresh runs'}</button>
      </div>}
      {!!runs.data?.length && <label className="block text-sm font-semibold">Choose a saved group of scores
        <select className={control + ' mt-2'} value={runId} onChange={e => { setSelected(e.target.value); setError('') }}>
          {runs.data.map(run => <option key={run.id} value={run.id}>{modelLabel(run.modelId)} · {run.rowCount} hospital records · {new Date(run.createdAt).toLocaleString()}</option>)}
        </select>
      </label>}
      {runId && detail.isPending && <p role="status">Loading scores…</p>}
      {detail.isError && <p role="alert" className="text-danger">Could not load these scores.</p>}
      {detail.data && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">Research model {detail.data.run.modelVersion} · Highest score shown first · Score is not a percent chance</p>
          {!engineer && (() => {
            const pendingCount = detail.data.estimates.filter(item => !item.reviewedAt).length
            return <button type="button" className={action} disabled={pendingCount === 0 || reviewAll.isPending || review.isPending}
              onClick={() => { if (runId) reviewAll.mutate(runId) }}>
              {reviewAll.isPending ? 'Marking…' : pendingCount ? `Mark all reviewed (${pendingCount})` : 'All reviewed'}
            </button>
          })()}
        </div>
        {detail.data.estimates.map(item => <article key={item.id} className="rounded-2xl border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">Record {item.memberRef}</h3>
            <span className="font-semibold text-accent">{item.score}/100</span>
          </div>
          <p className="mt-2 text-sm text-muted">What affected this score</p>
          <ul className="list-inside list-disc text-sm text-muted-strong">{item.factors.map(factor =>
            <li key={factor.label}>{clinicalReasonLabel(factor.label)} · {factor.direction === 'raises' ? 'increases' : 'decreases'} the score</li>)}</ul>
          {!engineer && (item.reviewedAt ? <p className="mt-3 text-sm text-primary">Reviewed</p> :
            <button type="button" className="mt-3 text-sm font-semibold text-accent hover:underline" disabled={review.isPending || reviewAll.isPending}
              onClick={() => review.mutate(item.id)}>Mark reviewed</button>)}
        </article>)}
      </>}
    </section>
  </div>
}
