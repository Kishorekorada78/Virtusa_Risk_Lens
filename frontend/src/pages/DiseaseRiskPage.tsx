import { useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Activity, AlertCircle, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { http } from '@/services/api/http'
import { DiseaseBatchPanel } from '@/components/DiseaseBatchPanel'
import { clinicalFieldLabel, clinicalReasonLabel } from '@/lib/clinicalLanguage'

type Field = { key: string; label: string; kind: 'number' | 'choice'; min?: number; max?: number; options?: string[] }
type Metrics = { encounters: number; events: number; rocAuc: number; prAuc: number; brier: number }
type Model = {
  id: string; label: string; cohort: string; outcome: string; available: boolean
  report: null | { version: string; source: string; trainEncounters: number; metrics: { test: Metrics }; limitations: string[] }
}
type Catalog = { features: Field[]; models: Model[] }
type Result = { label: string; score: number; outcome: string; version: string; notice: string; factors: { label: string; direction: string }[] }

export function DiseaseRiskPage() {
  const catalog = useQuery({ queryKey: ['disease-risk-models'], queryFn: () => http.get<Catalog>('/disease-risk/models') })
  const [modelId, setModelId] = useState('type1_diabetes')
  const [values, setValues] = useState<Record<string, string>>({})
  const [confirmed, setConfirmed] = useState(false)
  const score = useMutation({ mutationFn: (body: { modelId: string; features: Record<string, string | number>; cohortConfirmed: boolean }) => http.post<Result>('/disease-risk/score', body) })
  const selected = catalog.data?.models.find((model) => model.id === modelId)

  function changeModel(id: string) {
    setModelId(id)
    setValues({})
    setConfirmed(false)
    score.reset()
  }

  function changeField(key: string, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }))
    score.reset()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!catalog.data || !confirmed || !selected?.available) return
    const features = Object.fromEntries(catalog.data.features.map((field) => [field.key, field.kind === 'number' ? Number(values[field.key]) : values[field.key]]))
    score.mutate({ modelId, features, cohortConfirmed: confirmed })
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <PageHeader title="Disease score research" description="Review research scores for hospital return within 30 days after discharge, separately for each disease group." sampleData={false} />
      <div className="card-surface flex gap-3 p-4 text-sm text-muted-strong" role="note">
        <AlertCircle className="h-5 w-5 shrink-0 text-warning" aria-hidden />
        <p>Research practice only. These older models have not been checked enough for patient-care decisions. A score is not a diagnosis.</p>
      </div>
      {catalog.isPending && <p role="status">Loading available models…</p>}
      {catalog.isError && <div className="card-surface p-5" role="alert">Risk models are unavailable. <button className="ml-2 font-semibold text-accent" onClick={() => catalog.refetch()}>Try again</button></div>}
      {catalog.data && selected && <>
        <form onSubmit={submit} className="card-surface space-y-5 p-5 sm:p-7">
          <div>
            <label htmlFor="disease-model" className="mb-2 block text-sm font-semibold">Choose the patient group</label>
            <select id="disease-model" value={modelId} onChange={(event) => changeModel(event.target.value)} className="h-11 w-full rounded-control border border-border bg-surface px-3 text-foreground" disabled={score.isPending}>
              {catalog.data.models.map((model) => <option key={model.id} value={model.id}>{model.label}{model.available ? '' : ' (unavailable)'}</option>)}
            </select>
            <p className="mt-2 text-sm text-muted">{clinicalReasonLabel(selected.cohort)}. What the score estimates: {clinicalReasonLabel(selected.outcome)}.</p>
          </div>
          <fieldset disabled={score.isPending} className="grid gap-4 sm:grid-cols-2">
            <legend className="sr-only">Health information at discharge</legend>
            {catalog.data.features.map((field) => <label key={field.key} className="flex flex-col gap-2 text-sm font-semibold">
              {clinicalFieldLabel(field.label)}
              {field.kind === 'choice' ? <select aria-label={field.label} required value={values[field.key] ?? ''} onChange={(e) => changeField(field.key, e.target.value)} className="h-11 rounded-control border border-border bg-surface px-3 font-normal">
                <option value="">Select a value</option>
                {field.options?.map((option) => <option key={option} value={option}>{option === 'not_recorded' ? 'Not recorded' : option}</option>)}
              </select> : <input aria-label={field.label} type="number" required step="1" min={field.min} max={field.max} value={values[field.key] ?? ''} onChange={(e) => changeField(field.key, e.target.value)} className="h-11 rounded-control border border-border bg-surface px-3 font-normal" />}
            </label>)}
          </fieldset>
          <label className="flex items-start gap-3 text-sm text-muted-strong">
            <input type="checkbox" required disabled={score.isPending} checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); score.reset() }} className="mt-1 accent-accent" />
            <span>I confirm this record belongs to the selected patient group and the patient went home after the hospital stay.</span>
          </label>
          <button type="submit" disabled={!selected.available || score.isPending} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent disabled:opacity-60">
            {score.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />} Calculate estimate
          </button>
          {!selected.available && <p role="alert" className="text-sm text-danger">This scoring method is not ready.</p>}
          {score.isError && <p role="alert" className="text-sm text-danger">Could not calculate the estimate. Check the fields and try again.</p>}
        </form>
        {score.data && <section className="card-surface space-y-3 p-5 sm:p-7" aria-live="polite">
          <h2 className="font-heading text-xl font-semibold">{score.data.label} hospital-return score</h2>
          <p className="text-3xl font-semibold text-accent">{score.data.score}/100</p>
          <p className="text-sm text-muted">Research score, not a percent chance. {clinicalReasonLabel(score.data.outcome)}. {clinicalReasonLabel(score.data.notice)}</p>
          <h3 className="font-semibold">What affected this score</h3>
          <ul className="list-inside list-disc text-sm text-muted-strong">{score.data.factors.map((factor) => <li key={factor.label}>{clinicalReasonLabel(factor.label)} — {factor.direction === 'raises' ? 'increases' : 'decreases'} the score</li>)}</ul>
          <p className="text-xs text-muted">These are factors used by the model; they do not prove what caused a hospital return. Research model {score.data.version}.</p>
        </section>}
        <DiseaseBatchPanel key={modelId} fields={catalog.data.features} modelId={modelId} available={selected.available} />
        {selected.report && <section className="card-surface space-y-2 p-5 sm:p-7">
          <h2 className="font-heading text-lg font-semibold">Model test results</h2>
          <p className="text-sm text-muted-strong">{selected.report.source} · {selected.report.metrics.test.encounters.toLocaleString()} separate test records</p>
          <p className="text-sm text-muted-strong">ROC AUC {selected.report.metrics.test.rocAuc} · PR AUC {selected.report.metrics.test.prAuc} · Brier {selected.report.metrics.test.brier}</p>
          <ul className="list-inside list-disc space-y-1 text-sm text-muted">{selected.report.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>}
      </>}
    </div>
  )
}
