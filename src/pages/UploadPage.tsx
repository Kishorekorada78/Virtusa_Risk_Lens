import { useCallback, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { ArrowRight, Check, CheckCircle2, FileUp, Loader2, UploadCloud, X } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { DatasetQualityCard } from '@/components/common/DatasetQualityCard'
import { ProcessingProgressCard, type ProcessingStepItem } from '@/components/common/ProcessingProgressCard'
import { ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { Button, buttonVariants, type ButtonStatus } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { IS_MOCK_MODE } from '@/services/api'
import { useUploadDataset, useValidateDataset } from '@/services/api/hooks'
import { EASE } from '@/lib/motion'
import type { DatasetUploadResult, DatasetValidationResult } from '@/types/domain'
import { cn } from '@/lib/utils'

interface DatasetForm {
  name: string
  customer: string
  description: string
  effectiveDate: string
}

const NEXT_STEPS = [
  'We validate the file',
  'We profile its columns',
  'The agent proposes a mapping',
  'You approve it. Nothing is scored before this.',
]

const VALIDATION_STAGES: readonly ProcessingStepItem[] = [
  { id: 'vs-parse', label: 'Parsing CSV headers and row counts' },
  { id: 'vs-profile', label: 'Profiling columns and missingness' },
  { id: 'vs-ids', label: 'Checking primary IDs and date formats' },
  { id: 'vs-summary', label: 'Preparing validation checklist' },
]

const UPLOAD_STAGES: readonly ProcessingStepItem[] = [
  { id: 'up-transfer', label: 'Uploading CSV file to backend' },
  { id: 'up-validate', label: 'Validating cohort rows and schema' },
  { id: 'up-suggest', label: 'Profiling columns & mapping rules' },
  { id: 'up-persist', label: 'Saving dataset to Neon Postgres' },
]

/** Upload page: retains the real File object, runs validation, uploads via API, and shows dataset summary. */
export function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [validation, setValidation] = useState<DatasetValidationResult | null>(null)
  const [uploadResult, setUploadResult] = useState<DatasetUploadResult | null>(null)
  const [revealed, setRevealed] = useState(0)
  const [submitStatus, setSubmitStatus] = useState<ButtonStatus>('idle')

  const validate = useValidateDataset()
  const uploadDataset = useUploadDataset()

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<DatasetForm>({ defaultValues: { name: '', customer: '', description: '', effectiveDate: '' } })

  const runValidation = useCallback(
    (file: File) => {
      setSelectedFile(file)
      setValidation(null)
      setUploadResult(null)
      setRevealed(0)
      validate.mutate(file, {
        onSuccess: (result) => {
          setValidation(result)
          result.checks.forEach((_, i) => {
            setTimeout(() => setRevealed(i + 1), 220 + i * 240)
          })
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, 'Validation failed.'))
        },
      })
    },
    [validate],
  )

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files?.[0]
    if (f) runValidation(f)
  }

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) runValidation(f)
  }

  const checks = validation?.checks ?? null
  const allRevealed = checks !== null && revealed >= checks.length
  const allPassed = validation?.allPassed ?? false

  const onSubmit = handleSubmit((values) => {
    if (!selectedFile) {
      toast.error('Choose a CSV file first.')
      return
    }
    setSubmitStatus('loading')
    uploadDataset.mutate(
      {
        file: selectedFile,
        name: values.name.trim() || selectedFile.name,
        customer: values.customer.trim() || undefined,
        description: values.description.trim() || undefined,
        effectiveDate: values.effectiveDate || undefined,
      },
      {
        onSuccess: (res) => {
          setSubmitStatus('success')
          setUploadResult(res)
          toast.success(
            `Dataset ${res.dataset.id} (${res.dataset.rows.toLocaleString('en-US')} rows) ready for mapping${IS_MOCK_MODE ? ' (sample mode)' : ''}.`,
          )
          setTimeout(() => setSubmitStatus('idle'), 900)
        },
        onError: (err) => {
          setSubmitStatus('idle')
          toast.error(getErrorMessage(err, 'Dataset upload failed.'))
        },
      },
    )
  })

  const fileSizeKb = selectedFile ? Math.max(1, Math.round(selectedFile.size / 1024)) : 0

  return (
    <PageTransition>
      <PageHeader
        title="Upload data"
        description="Bring in a claims or clinical extract as CSV. Nothing is scored until the mapping is approved."
        dataSource={uploadResult?.dataSource ?? validation?.dataSource}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Drop zone + fields */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              'card-panel relative flex flex-col items-center justify-center gap-3 overflow-hidden border-2 border-dashed p-10 text-center transition-colors',
              dragOver ? 'border-accent bg-accent-soft' : 'border-border bg-surface',
              (validate.isPending || uploadDataset.isPending) && 'border-accent/55',
            )}
            aria-label="Dataset drop zone"
          >
            <motion.div
              animate={{ scale: dragOver ? 1.08 : 1, y: dragOver ? -4 : 0 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="relative flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-strong dark:text-accent"
            >
              {(validate.isPending || uploadDataset.isPending) ? (
                <>
                  <span className="absolute inset-0 animate-ping rounded-full bg-accent/20" aria-hidden />
                  <Loader2 className="relative h-7 w-7 animate-spin" aria-hidden />
                </>
              ) : (
                <UploadCloud className="h-7 w-7" aria-hidden />
              )}
            </motion.div>
            <p className="text-sm font-semibold text-foreground">
              {validate.isPending
                ? 'Scanning & validating CSV file…'
                : uploadDataset.isPending
                  ? 'Uploading & processing dataset…'
                  : dragOver
                    ? 'Drop to upload'
                    : 'Drag a CSV here, or'}
              {!dragOver && !validate.isPending && !uploadDataset.isPending && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    choose a file
                  </button>
                </>
              )}
            </p>
            <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted">
              <span>CSV up to ~50 MB</span>
              <span>Claims or clinical extract</span>
              {IS_MOCK_MODE && <span>Sample preview mode</span>}
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={onPick}
              disabled={validate.isPending || uploadDataset.isPending}
              className="sr-only"
              aria-label="Choose dataset file"
            />
            {selectedFile && (
              <p className="mt-1 inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold">
                <FileUp className="h-3.5 w-3.5 text-accent" aria-hidden />
                {selectedFile.name} · {fileSizeKb.toLocaleString('en-US')} KB
                {validation && ` · ${validation.rows.toLocaleString('en-US')} rows`}
              </p>
            )}
            {(validate.isPending || uploadDataset.isPending) && (
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-surface-2">
                <motion.div
                  className="h-full w-1/3 rounded-full bg-accent"
                  animate={{ x: ['-100%', '350%'] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                />
              </div>
            )}
          </div>

          <AnimatePresence>
            {uploadDataset.isPending && (
              <ProcessingProgressCard
                active={uploadDataset.isPending}
                title={`Uploading & processing ${selectedFile?.name ?? 'dataset'}`}
                subtitle="Validating schema, generating suggested mappings, and persisting to Neon Postgres."
                steps={UPLOAD_STAGES}
              />
            )}
          </AnimatePresence>

          {uploadDataset.isError && (
            <ErrorState
              title="Upload failed"
              error={uploadDataset.error}
              onRetry={() => onSubmit()}
              isRetrying={uploadDataset.isPending}
            />
          )}

          {uploadResult && (
            <div className="card-surface flex flex-col gap-3 border-primary/35 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Dataset registered: <code className="font-mono text-xs">{uploadResult.dataset.id}</code>
                    </p>
                    <p className="text-xs text-muted">
                      {uploadResult.dataset.name} · {uploadResult.dataset.rows.toLocaleString('en-US')} rows ·{' '}
                      {uploadResult.dataset.sizeKb.toLocaleString('en-US')} KB
                    </p>
                  </div>
                </div>
                <Link to="/mapping" className={cn(buttonVariants({ size: 'sm' }))}>
                  Continue to mapping
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </div>
          )}

          {(uploadResult?.quality ?? validation?.quality) && (
            <DatasetQualityCard
              dataset={uploadResult?.dataset ?? null}
              quality={(uploadResult?.quality ?? validation?.quality)!}
            />
          )}

          <form
            className="card-panel flex flex-col gap-5 p-6"
            onSubmit={onSubmit}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dataset-name">Dataset name</Label>
                <Input
                  id="dataset-name"
                  placeholder="Q4 Commercial Claims Cohort"
                  aria-invalid={!!errors.name}
                  {...register('name', {
                    required: 'Dataset name is required',
                    setValueAs: (v: string) => v,
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue('name', e.target.value),
                  })}
                />
                {errors.name && <p className="text-xs font-medium text-danger">{errors.name.message}</p>}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dataset-customer">Customer</Label>
                <Input
                  id="dataset-customer"
                  placeholder="Health Plan Name"
                  {...register('customer')}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dataset-desc">Description</Label>
              <Textarea
                id="dataset-desc"
                placeholder="What this extract covers, e.g. claims window, eligibility notes"
                {...register('description')}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dataset-date">Prediction date</Label>
              <Input id="dataset-date" type="date" {...register('effectiveDate')} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <Link to="/mapping" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
                Go to mapping approval
              </Link>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    reset()
                    setSelectedFile(null)
                    setValidation(null)
                    setUploadResult(null)
                    setRevealed(0)
                    if (inputRef.current) inputRef.current.value = ''
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" shine status={submitStatus} disabled={validate.isPending || submitStatus !== 'idle'}>
                  {submitStatus === 'idle' && (
                    <>
                      Upload and register
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Right rail: What happens next + Validation checklist */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="card-surface p-6">
            <h2 className="font-heading text-base font-semibold">What happens next</h2>
            <ol className="mt-4 flex flex-col gap-2.5">
              {NEXT_STEPS.map((label, i) => (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm text-foreground"
                >
                  <span className="font-heading text-xs font-bold text-accent">{i + 1}</span>
                  <span>{label}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              The agent sees column names and summary statistics only, never member rows.
            </p>
          </div>

          <div className="card-surface p-6">
            <h2 className="font-heading text-base font-semibold">Validation checklist</h2>
            <p className="mt-1 text-xs text-muted">
              {selectedFile
                ? validate.isPending
                  ? `Validating “${selectedFile.name}”…`
                  : `Checked “${selectedFile.name}”`
                : 'Checks run automatically after you choose a file.'}
            </p>

            {validate.isError && selectedFile && (
              <div className="mt-4">
                <ErrorState
                  title="Validation failed"
                  error={validate.error}
                  onRetry={() => runValidation(selectedFile)}
                  isRetrying={validate.isPending}
                />
              </div>
            )}

            <ul className="mt-5 flex flex-col gap-3">
              {!checks && !selectedFile && (
                <li className="text-sm text-muted">No file yet. The six checks appear here.</li>
              )}
              {validate.isPending && (
                <li>
                  <ProcessingProgressCard
                    active={validate.isPending}
                    title="Inspecting CSV file…"
                    subtitle="Running header, completeness, identifier, and date checks."
                    steps={VALIDATION_STAGES}
                    stepIntervalMs={500}
                    className="border-border p-4 shadow-none hover:translate-y-0"
                  />
                </li>
              )}
              {checks && (
                <>
                  {checks.map((check, i) => {
                    const shown = i < revealed
                    return (
                      <li key={check.id} className="flex items-start gap-3">
                        <span
                          className={cn(
                            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                            shown
                              ? check.passed
                                ? 'border-accent bg-accent text-on-accent'
                                : 'border-danger bg-danger text-white'
                              : 'border-border bg-surface-2 text-muted-strong dark:text-muted',
                          )}
                        >
                          <AnimatePresence>
                            {shown && (
                              <motion.span
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0, opacity: 0 }}
                                transition={{ duration: 0.2, ease: EASE }}
                              >
                                {check.passed ? (
                                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                                ) : (
                                  <X className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                                )}
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                        <div className={cn('transition-opacity duration-300', shown ? 'opacity-100' : 'opacity-40')}>
                          <p className="text-sm font-semibold text-foreground">{check.label}</p>
                          <p className="text-xs text-muted">{check.detail}</p>
                        </div>
                      </li>
                    )
                  })}
                  <li
                    aria-live="polite"
                    className={cn(
                      'mt-2 flex items-center justify-between rounded-control bg-surface-2 px-3 py-2.5 transition-opacity',
                      allRevealed ? 'opacity-100' : 'opacity-0',
                    )}
                  >
                    <span className="text-sm font-semibold">
                      {allPassed ? 'All checks passed' : 'Validation issues found'}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold',
                        allPassed ? 'bg-accent text-on-accent' : 'bg-danger/15 text-danger',
                      )}
                    >
                      {allPassed ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden /> Ready for mapping
                        </>
                      ) : (
                        <>
                          <X className="h-3.5 w-3.5" aria-hidden /> Review file
                        </>
                      )}
                    </span>
                  </li>
                </>
              )}
            </ul>
            <p className="mt-5 border-t border-border pt-4 text-xs text-muted">
              {IS_MOCK_MODE
                ? 'Browser preview validation: CSV rows and columns are inspected locally without a backend server.'
                : 'Validated against the RiskLens backend validation endpoint.'}
            </p>
            {validation?.issues && validation.issues.length > 0 && (
              <div className="mt-4 rounded-control border border-danger/30 bg-danger/5 p-3.5">
                <p className="text-xs font-semibold text-danger">
                  Quarantined row issues ({validation.issues.length})
                </p>
                <ul className="mt-2 flex max-h-48 flex-col gap-1.5 overflow-y-auto pr-1 text-xs text-muted">
                  {validation.issues.slice(0, 15).map((iss, idx) => (
                    <li key={`${iss.rowNumber}-${iss.field}-${idx}`}>
                      <span className="font-semibold text-foreground">Row {iss.rowNumber}</span>
                      {iss.memberId ? ` (${iss.memberId})` : ''}: [{iss.code}] {iss.message}
                    </li>
                  ))}
                  {validation.issues.length > 15 && (
                    <li className="font-medium text-foreground">
                      +{validation.issues.length - 15} more issue(s) recorded on upload.
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
