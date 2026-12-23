import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { Lock } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { ProgressRing } from '@/components/common/ProgressRing'
import { DatasetQualityCard } from '@/components/common/DatasetQualityCard'
import { ProcessingProgressCard, type ProcessingStepItem } from '@/components/common/ProcessingProgressCard'
import { EmptyState, ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { Tip } from '@/components/ui/tooltip'
import { Button, buttonVariants, type ButtonStatus } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useApproveField,
  useApproveMapping,
  useMapping,
  useUpdateMappingField,
  useUpdateValueRule,
} from '@/services/api/hooks'
import { IS_MOCK_MODE } from '@/services/api'
import { SampleDataNote } from '@/components/common/SampleDataNote'
import type { MappingField } from '@/types/domain'
import { cn } from '@/lib/utils'
import { clinicalFieldLabel, clinicalReasonLabel } from '@/lib/clinicalLanguage'

const SCORING_STAGES: readonly ProcessingStepItem[] = [
  { id: 'sc-lock', label: 'Saving the approved column matches' },
  { id: 'sc-validate', label: 'Checking the records and values' },
  { id: 'sc-model', label: 'Calculating sample risk scores and reasons' },
  { id: 'sc-save', label: 'Saving scores for the care team to review' },
]

function ConfidenceRing({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  return (
    <ProgressRing value={value} size={52} strokeWidth={5} label={`Suggested column-match score ${pct} percent; check the match before approval`}>
      <span className="text-[11px] font-bold tabular-nums text-foreground">{pct}%</span>
    </ProgressRing>
  )
}

function normalizeHeader(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

function FieldRow({
  field,
  targetOptions,
  disabled,
  onToggle,
  onChangeTarget,
}: {
  field: MappingField
  targetOptions: string[]
  disabled?: boolean
  onToggle: (approved: boolean) => void
  onChangeTarget: (target: string) => void
}) {
  const excluded = field.target === 'unmapped'
  const restored = !excluded && field.confidence === 0 && normalizeHeader(field.source) === field.target
  const options = Array.from(new Set([field.target, ...(field.targetOptions ?? targetOptions)]))

  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-border py-4 last:border-0">
      {!excluded && !restored && <ConfidenceRing value={field.confidence} />}
      {restored && <Badge variant="soft">Exact match</Badge>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-foreground">
            {clinicalFieldLabel(field.source)}
          </code>
          <span aria-hidden className="text-muted">→</span>
          {options.length > 1 ? (
            <Select value={field.target} onValueChange={onChangeTarget} disabled={disabled}>
              <SelectTrigger
                className="h-8 w-auto min-w-44 max-w-64 text-xs font-semibold"
                aria-label={`Target field for ${field.source}`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((opt) => (
                  <SelectItem key={opt} value={opt}>
                    {clinicalFieldLabel(opt)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-sm font-semibold text-foreground">{clinicalFieldLabel(field.target)}</span>
          )}
          {field.required ? (
              <Badge variant="soft">Needed for scoring</Badge>
          ) : (
              <Badge variant="neutral">Extra information</Badge>
          )}
          {!excluded && !restored && field.confidence < 0.75 && (
            <Badge variant="outline" className="border-gold/30 bg-gold-soft text-gold-text dark:text-gold">
              Please check this match
            </Badge>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{field.source === 'diabetes_type' && excluded ? 'Shown on the patient record. This column does not change the score.' : restored ? 'The column name matches this model input.' : clinicalReasonLabel(field.description)}</p>
        <p className="mt-1 text-[11px] text-muted">File column: <code>{field.source}</code> · Current selection: <code>{field.target}</code></p>
      </div>
      {excluded ? <span className="text-xs font-medium text-muted">{field.source === 'diabetes_type' ? 'Display only' : 'Excluded from scoring'}</span> : (
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
            field.approved
              ? 'border border-primary/25 bg-mint text-primary-dark dark:border-primary/35 dark:bg-mint dark:text-primary'
              : 'border border-gold/30 bg-gold-soft text-gold-text dark:text-gold',
          )}
        >
          {field.approved ? 'Approved' : 'Pending'}
        </span>
        <Switch
          checked={field.approved}
          disabled={disabled}
          onCheckedChange={onToggle}
          aria-label={`Confirm that ${clinicalFieldLabel(field.source)} matches ${clinicalFieldLabel(field.target)}`}
        />
      </div>
      )}
    </li>
  )
}

/** Mapping review: safe matches are confirmed automatically, with an engineer scoring gate. */
export function MappingPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useMapping()
  const approveField = useApproveField()
  const updateField = useUpdateMappingField()
  const updateValueRule = useUpdateValueRule()
  const approveMapping = useApproveMapping()
  const navigate = useNavigate()
  const [restoring, setRestoring] = useState(false)
  const [status, setStatus] = useState<ButtonStatus>('idle')

  if (isLoading) {
    return (
      <PageTransition>
      <PageHeader title="Match and approve columns" description="Loading file columns…" />
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-card lg:col-span-8" />
          <Skeleton className="h-64 rounded-card lg:col-span-4" />
        </div>
      </PageTransition>
    )
  }

  if (isError || !data) {
    return (
      <PageTransition>
        <PageHeader title="Match and approve columns" description="Check that each file column matches the right health information." />
        <ErrorState
          title="Could not load mapping fields"
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      </PageTransition>
    )
  }

  const { fields, progress, targetOptions = [], valueRules = [], dataset, dataSource } = data
  const ready = progress.allApproved && fields.length > 0 && !restoring
  // Older uploads cleared every competing suggestion, including unique exact names.
  const exactMatches = fields.filter(field => {
    const name = normalizeHeader(field.source)
    return field.target === 'unmapped' && !field.approved && name !== 'unmapped'
      && targetOptions.includes(name) && !fields.some(other => other.target === name)
      && !fields.some(other => other.id !== field.id && normalizeHeader(other.source) === name)
  })
  const restoreExact = async () => {
    setRestoring(true)
    try {
      for (const field of exactMatches) {
        await updateField.mutateAsync({
          fieldId: field.id, patch: { target: normalizeHeader(field.source), approved: true },
        })
      }
      toast.success('Exact matches saved. Review the columns before calculating scores.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save all matches. Check the remaining columns.'))
      await refetch()
    } finally {
      setRestoring(false)
    }
  }

  const onFinalApprove = () => {
    setStatus('loading')
    approveMapping.mutate(undefined, {
      onSuccess: () => {
        setStatus('success')
        toast.success(`Column matches confirmed. Score calculation completed${IS_MOCK_MODE ? ' (sample only)' : ''}.`)
        setTimeout(() => {
          setStatus('idle')
          navigate(IS_MOCK_MODE ? '/upload' : '/monitoring')
        }, 900)
      },
      onError: (err) => {
        setStatus('idle')
        toast.error(getErrorMessage(err, 'Could not approve mapping.'))
      },
    })
  }

  return (
    <PageTransition>
      <PageHeader
        title="Match and approve columns"
        description="Exact and known column matches are confirmed automatically. Check unclear matches before calculating scores. Disease research is separate."
        dataSource={dataSource}
        actions={
          <span className="rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-muted-strong dark:text-muted">
            {IS_MOCK_MODE ? 'Automatic matches · Sample data' : 'Automatic matches · Engineer check'}
          </span>
        }
      />

      {dataset?.quality && (
        <DatasetQualityCard dataset={dataset} quality={dataset.quality} className="mb-5" />
      )}

      <AnimatePresence>
        {approveMapping.isPending && (
          <ProcessingProgressCard
            active={approveMapping.isPending}
            title={`Checking ${dataset?.name ?? 'file'} and calculating sample scores`}
            subtitle="Checking approved records, calculating scores, and saving them for the care team to review."
            steps={SCORING_STAGES}
            className="mb-5"
          />
        )}
      </AnimatePresence>

      {fields.length === 0 ? (
        <EmptyState
          title="No mapping fields available"
          description="Upload a file first so the system can suggest which columns match the health fields."
          action={
            <Link to="/upload" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Go to upload
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="card-panel p-6 lg:col-span-8">
            <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold">File columns and matching health fields</h2>
            <p className="mt-1 text-xs text-muted">Exact names and known synonyms are confirmed automatically. Similar or ambiguous names stay pending. The circle is a suggestion score, not proof that the meaning is correct.</p>
              <SampleDataNote dataSource={dataSource} />
            </div>
            {exactMatches.length > 0 && (
              <div className="my-4 rounded-control border border-border bg-surface-2 p-4">
                <p className="mb-3 text-sm">Exact matches found for {exactMatches.map(f => f.source).join(', ')}.</p>
                <Button type="button" disabled={restoring || approveField.isPending || updateField.isPending}
                  onClick={() => void restoreExact()}>
                  {restoring ? 'Saving matches…' : 'Restore and confirm exact matches'}
                </Button>
              </div>
            )}
            <ul className="mt-2">
              {fields.map((field) => (
                <FieldRow
                  key={field.id}
                  field={field}
                  targetOptions={targetOptions}
                  disabled={restoring || approveField.isPending || updateField.isPending}
                  onToggle={(approved) =>
                    approveField.mutate(
                      { fieldId: field.id, approved },
                      { onError: (err) => toast.error(getErrorMessage(err, 'Failed to update approval.')) },
                    )
                  }
                  onChangeTarget={(target) =>
                    updateField.mutate(
                      { fieldId: field.id, patch: { target } },
                      {
                        onSuccess: () => toast.success(`Updated ${field.source} → ${target}`),
                        onError: (err) => toast.error(getErrorMessage(err, 'Could not save the selected health field.')),
                      },
                    )
                  }
                />
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-5 lg:col-span-4">
            <div className="card-surface flex flex-col gap-5 p-6">
              <h2 className="font-heading text-base font-semibold">Columns needed to calculate scores</h2>
              <div className="flex items-center gap-4">
                <ProgressRing
                  value={progress.totalRequired ? progress.approvedRequired / progress.totalRequired : 0}
                  size={84}
                  strokeWidth={8}
                  label={`${progress.approvedRequired} of ${progress.totalRequired} required fields approved`}
                >
                  <span className="font-heading text-lg font-bold tabular-nums">
                    {progress.approvedRequired}/{progress.totalRequired}
                  </span>
                </ProgressRing>
                <p className="text-sm leading-relaxed text-muted">
                  {ready
                    ? 'All needed columns are confirmed. You can start calculating scores.'
                    : 'Check pending required columns. Every needed column must be confirmed before calculating scores.'}
                </p>
              </div>

              <Tip
                side="top"
                label={
                  ready
                    ? 'Confirms the reviewed column matches and starts calculating scores'
                    : 'Resolve pending required columns first so each score uses the right information'
                }
              >
                <div className="w-full">
                  <Button
                    className="w-full"
                    size="lg"
                    disabled={!ready || status !== 'idle'}
                    status={status}
                    shine={ready && status === 'idle'}
                    onClick={onFinalApprove}
                    key={ready ? 'enabled' : 'disabled'}
                  >
                    {status === 'idle' && (
                      <>
                        <Lock className={cn('h-4 w-4', ready && 'hidden')} aria-hidden />
                        {progress.approvedRequired === progress.totalRequired ? 'Confirm matches and calculate scores' : 'Resolve matches to calculate scores'}
                      </>
                    )}
                  </Button>
                </div>
              </Tip>

              {ready && status === 'idle' && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="text-xs font-medium text-accent"
                >
                  Ready: you can confirm the columns now.
                </motion.p>
              )}

              <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted">
                Extra details such as preferred language can remain unchecked. They help plan follow-up but do not change the score.
              </p>
            </div>

            {valueRules.length > 0 && (
              <div className="card-surface p-6">
                <h2 className="font-heading text-base font-semibold">Visit type labels</h2>
                <p className="mt-1 text-xs text-muted">Match the words in the file to hospital stay, emergency visit, or clinic visit.</p>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {valueRules.map((rule) =>
                    rule.editable ? (
                      <li
                        key={rule.id}
                        className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface-2/60 px-3.5 py-2 text-sm"
                      >
                        <code className="shrink-0 whitespace-nowrap font-mono text-xs text-muted">
                          {rule.sourceValue}
                        </code>
                        <Select
                          value={rule.targetValue === 'UNMAPPED' ? '' : rule.targetValue}
                          disabled={updateValueRule.isPending}
                          onValueChange={(targetValue) =>
                            updateValueRule.mutate(
                              { ruleId: rule.id, targetValue },
                              {
                                onSuccess: () => toast.success(`Rule updated: ${rule.sourceValue} → ${targetValue}`),
                                onError: (err) => toast.error(getErrorMessage(err, 'Failed to update rule.')),
                              },
                            )
                          }
                        >
                          <SelectTrigger className="h-8 w-32 text-xs" aria-label="Choose encounter type target">
                            <SelectValue placeholder="Choose" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="INPATIENT">Hospital stay</SelectItem>
                            <SelectItem value="ED">Emergency visit</SelectItem>
                            <SelectItem value="OUTPATIENT">Clinic visit</SelectItem>
                            <SelectItem value="NONE">Not specified</SelectItem>
                          </SelectContent>
                        </Select>
                      </li>
                    ) : (
                      <li
                        key={rule.id}
                        className="flex items-center justify-between rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm"
                      >
                        <code className="font-mono text-xs text-foreground">{rule.sourceValue}</code>
                        <code className="font-mono text-xs font-semibold text-accent-strong dark:text-accent">
                          {rule.targetValue}
                        </code>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </PageTransition>
  )
}
