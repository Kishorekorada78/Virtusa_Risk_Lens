import { useState, type ChangeEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Download, Upload } from 'lucide-react'
import { http } from '@/services/api/http'
import { parseDiseaseCsv, type DiseaseField, type DiseaseRow } from '@/lib/diseaseCsv'

type BatchResult = { results: { rowNumber: number; score: number; probability: number; version: string }[] }

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DiseaseBatchPanel({ fields, modelId, available }: { fields: DiseaseField[]; modelId: string; available: boolean }) {
  const [rows, setRows] = useState<DiseaseRow[]>([])
  const [ignoredId, setIgnoredId] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [filename, setFilename] = useState('')
  const batch = useMutation({ mutationFn: () => http.post<BatchResult>('/disease-risk/score-batch', { modelId, rows, cohortConfirmed: confirmed }) })

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setRows([]); setIgnoredId(false); setConfirmed(false); setError(''); setFilename(''); batch.reset()
    if (!file) return
    try {
      if (file.size > 1024 * 1024) throw new Error('Choose a CSV smaller than 1 MB.')
      const parsed = parseDiseaseCsv(await file.text(), fields)
      setRows(parsed.rows); setIgnoredId(parsed.ignoredId); setFilename(file.name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the CSV.')
    }
  }

  return <section className="card-surface space-y-4 p-5 sm:p-7">
    <h2 className="font-heading text-lg font-semibold">Score several records from a CSV file</h2>
    <p className="text-sm text-muted">Use up to 250 hospital records from the selected disease group. A record-code column is not sent to the scoring service. Do not include names or other identifying details.</p>
    <button type="button" className="inline-flex items-center gap-2 font-semibold text-accent" onClick={() => download('risklens-clinical-template.csv', fields.map((f) => f.key).join(',') + '\n')}>
      <Download className="h-4 w-4" /> Download example CSV layout
    </button>
    <label className="flex flex-col gap-2 text-sm font-semibold"><span className="inline-flex items-center gap-2"><Upload className="h-4 w-4" /> Choose the CSV file</span>
      <input type="file" accept=".csv,text/csv" disabled={batch.isPending || !available} onChange={loadFile} className="text-sm font-normal" />
    </label>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {rows.length > 0 && <>
      <p className="text-sm text-muted">{filename} · {rows.length} hospital records ready</p>
      {ignoredId && <p role="status" className="text-sm text-muted">The record-code column stays in your browser and is not sent for scoring. Results are listed by row number.</p>}
      <label className="flex items-start gap-3 text-sm text-muted-strong"><input type="checkbox" disabled={batch.isPending} checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); batch.reset() }} className="mt-1 accent-accent" />I confirm every record belongs to the selected disease group and the patient went home after the hospital stay.</label>
      <button type="button" disabled={!confirmed || batch.isPending || !available} onClick={() => batch.mutate()} className="rounded-full bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-60">{batch.isPending ? 'Calculating scores…' : 'Calculate scores for these records'}</button>
    </>}
    {batch.isError && <p role="alert" className="text-sm text-danger">The batch could not be scored. Check the field ranges and try again.</p>}
    {batch.data && <button type="button" className="inline-flex items-center gap-2 font-semibold text-accent" onClick={() => download('risklens-research-estimates.csv', 'row_number,score_out_of_100,probability,model_version\n' + batch.data.results.map((r) => `${r.rowNumber},${r.score},${r.probability},${r.version}`).join('\n'))}>
      <Download className="h-4 w-4" /> Download {batch.data.results.length} sample scores
    </button>}
  </section>
}
