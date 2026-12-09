import { useCallback, useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { ArrowRight, Check, FileUp, UploadCloud } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { Button, type ButtonStatus } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useValidateDataset } from '@/services/api/hooks'
import { EASE } from '@/lib/motion'
import type { ValidationCheck } from '@/types/domain'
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

/** Upload page: animated drop zone, dataset fields, validation checklist ticking in one by one. */
export function UploadPage() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState<{ name: string; sizeKb: number } | null>(null)
  const [checks, setChecks] = useState<ValidationCheck[] | null>(null)
  const [revealed, setRevealed] = useState(0)
  const validate = useValidateDataset()

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<DatasetForm>({ defaultValues: { name: '', customer: '', description: '', effectiveDate: '' } })

  const runValidation = useCallback(
    (name: string, sizeKb: number) => {
      setFile({ name, sizeKb })
      setChecks(null)
      setRevealed(0)
      const rows = 800 + Math.floor(Math.random() * 900)
      validate.mutate(
        { name, rows },
        {
          onSuccess: (result) => {
            setChecks(result)
            // Tick checks in one by one (350ms apart), movement-safe.
            result.forEach((_, i) => {
              setTimeout(() => setRevealed(i + 1), 400 + i * 350)
            })
          },
        },
      )
    },
    [validate],
  )

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files?.[0]
    if (f) runValidation(f.name, Math.max(1, Math.round(f.size / 1024)))
  }

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) runValidation(f.name, Math.max(1, Math.round(f.size / 1024)))
  }

  const allDone = checks !== null && revealed >= checks.length

  const onSubmit = handleSubmit(async (values) => {
    if (!file) {
      toast.error('Choose a file first: drop a CSV above.')
      return
    }
    toast.success(`Dataset “${values.name || file.name}” queued for mapping (sample only).`)
    navigate('/mapping')
  })

  return (
    <PageTransition>
      <PageHeader
        title="Upload data"
        description="Bring in a claims or clinical extract as CSV. Nothing is scored until the mapping is approved."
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
              'flex flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed p-10 text-center transition-colors',
              dragOver ? 'border-accent bg-accent-soft' : 'border-border bg-surface',
            )}
            aria-label="Dataset drop zone"
          >
            <motion.div
              animate={{ scale: dragOver ? 1.08 : 1, y: dragOver ? -4 : 0 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-strong dark:text-accent"
            >
              <UploadCloud className="h-7 w-7" aria-hidden />
            </motion.div>
            <p className="text-sm font-semibold text-foreground">
              {dragOver ? 'Drop to upload' : 'Drag a CSV here, or'}
              {!dragOver && (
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
              <span>Sample data only</span>
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={onPick}
              className="sr-only"
              aria-label="Choose dataset file"
            />
            {file && (
              <p className="mt-1 inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold">
                <FileUp className="h-3.5 w-3.5 text-accent" aria-hidden />
                {file.name} · {file.sizeKb.toLocaleString('en-US')} KB
              </p>
            )}
          </div>

          <form
            className="flex flex-col gap-5 rounded-card border border-border bg-surface p-6 shadow-card dark:shadow-none"
            onSubmit={onSubmit}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dataset-name">Dataset name</Label>
                <Input
                  id="dataset-name"
                  placeholder="[DATASET NAME]"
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
                  placeholder="[CUSTOMER NAME]"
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
                    setFile(null)
                    setChecks(null)
                    setRevealed(0)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" shine>
                  Upload and validate
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Right rail: What happens next + Validation checklist */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-card border border-border bg-surface p-6 shadow-card dark:shadow-none">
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

          <div className="rounded-card border border-border bg-surface p-6 shadow-card dark:shadow-none">
            <h2 className="font-heading text-base font-semibold">Validation checklist</h2>
            <p className="mt-1 text-xs text-muted">
              {file ? `Checking “${file.name}”…` : 'Checks run automatically after you choose a file.'}
            </p>
            <ul className="mt-5 flex flex-col gap-3">
              {!checks && !file && (
                <li className="text-sm text-muted">No file yet. The six checks appear here.</li>
              )}
              {checks && (
                <>
                  {(checks as ValidationCheck[]).map((check, i) => (
                    <li key={check.id} className="flex items-start gap-3">
                      <span
                        className={cn(
                          'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                          i < revealed ? 'border-accent bg-accent text-on-accent' : 'border-border bg-surface-2 text-muted-strong dark:text-muted',
                        )}
                      >
                        <AnimatePresence>
                          {i < revealed && (
                            <motion.span
                              initial={{ scale: 0, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0, opacity: 0 }}
                              transition={{ duration: 0.2, ease: EASE }}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                      <div className={cn('transition-opacity duration-300', i < revealed ? 'opacity-100' : 'opacity-40')}>
                        <p className="text-sm font-semibold text-foreground">{check.label}</p>
                        <p className="text-xs text-muted">{check.detail}</p>
                      </div>
                    </li>
                  ))}
                  <li
                    aria-live="polite"
                    className={cn(
                      'mt-2 flex items-center justify-between rounded-control bg-surface-2 px-3 py-2.5 transition-opacity',
                      allDone ? 'opacity-100' : 'opacity-0',
                    )}
                  >
                    <span className="text-sm font-semibold">All checks passed</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-on-accent">
                      <Check className="h-3.5 w-3.5" aria-hidden /> Ready for mapping
                    </span>
                  </li>
                </>
              )}
            </ul>
            <p className="mt-5 border-t border-border pt-4 text-xs text-muted">
              Sample validation: nothing is sent to a server. Duration: instant, in-page.
            </p>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
