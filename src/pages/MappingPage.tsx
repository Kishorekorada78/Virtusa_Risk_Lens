import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Lock } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { PageTransition } from '@/components/common/PageTransition'
import { ProgressRing } from '@/components/common/ProgressRing'
import { Tip } from '@/components/ui/tooltip'
import { Button, type ButtonStatus } from '@/components/ui/button'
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
import { useApproveField, useApproveMapping, useMapping } from '@/services/api/hooks'
import { SampleDataNote } from '@/components/common/SampleDataNote'
import { cn } from '@/lib/utils'

function ConfidenceRing({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  return (
    <ProgressRing value={value} size={52} strokeWidth={5} label={`Mapping confidence ${pct} percent (sample)`}>
      <span className="text-[11px] font-bold tabular-nums text-foreground">{pct}%</span>
    </ProgressRing>
  )
}

function FieldRow({
  field,
  onToggle,
}: {
  field: { id: string; source: string; target: string; description: string; confidence: number; required: boolean; approved: boolean }
  onToggle: (approved: boolean) => void
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-border py-4 last:border-0">
      <ConfidenceRing value={field.confidence} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-foreground">
            {field.source}
          </code>
          <span aria-hidden className="text-muted">→</span>
          <span className="text-sm font-semibold text-foreground">{field.target}</span>
          {field.required ? (
            <Badge variant="soft">Required</Badge>
          ) : (
            <Badge variant="neutral">Optional</Badge>
          )}
          {field.confidence < 0.75 && (
            <Badge variant="outline" className="border-gold/30 bg-gold-soft text-gold-text dark:text-gold">
              Low confidence
            </Badge>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{field.description}</p>
      </div>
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
          onCheckedChange={onToggle}
          aria-label={`Approve mapping ${field.source} to ${field.target}`}
        />
      </div>
    </li>
  )
}

/** Mapping approval: per-field switches; final approval is gated on required fields. */
export function MappingPage() {
  const { data, isLoading } = useMapping()
  const approveField = useApproveField()
  const approveMapping = useApproveMapping()
  const navigate = useNavigate()
  const [status, setStatus] = useState<ButtonStatus>('idle')
  const [customRule, setCustomRule] = useState<string>('')

  if (isLoading || !data) {
    return (
      <PageTransition>
        <PageHeader title="Mapping approval" description="Loading mapping rows…" />
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-card lg:col-span-8" />
          <Skeleton className="h-64 rounded-card lg:col-span-4" />
        </div>
      </PageTransition>
    )
  }

  const { fields, progress } = data
  const ready = progress.allApproved

  const onFinalApprove = async () => {
    setStatus('loading')
    await new Promise((r) => setTimeout(r, 700))
    approveMapping.mutate(undefined, {
      onSuccess: () => {
        setStatus('success')
        toast.success('Mapping approved. Scoring run started (sample only).')
        setTimeout(() => {
          setStatus('idle')
          navigate('/upload')
        }, 900)
      },
    })
  }

  return (
    <PageTransition>
      <PageHeader
        title="Mapping approval"
        description="Approve each required field so scores stay traceable to data your team vetted."
        actions={
          <span className="rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-muted-strong dark:text-muted">
            Human step · Sample data
          </span>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-card border border-border bg-surface p-6 shadow-card lg:col-span-8 dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold">Dataset fields</h2>
            <SampleDataNote />
          </div>
          <ul className="mt-2">
            {fields.map((field) => (
              <FieldRow
                key={field.id}
                field={field}
                onToggle={(approved) => approveField.mutate({ fieldId: field.id, approved })}
              />
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="flex flex-col gap-5 rounded-card border border-border bg-surface p-6 shadow-card dark:shadow-none">
            <h2 className="font-heading text-base font-semibold">Required fields</h2>
            <div className="flex items-center gap-4">
              <ProgressRing
                value={progress.totalRequired ? progress.approvedRequired / progress.totalRequired : 0}
                size={84}
                strokeWidth={8}
                label={`${progress.approvedRequired} of ${progress.totalRequired} required fields approved`}
              >
                <span className="font-heading text-lg font-bold tabular-nums">{progress.approvedRequired}/{progress.totalRequired}</span>
              </ProgressRing>
              <p className="text-sm leading-relaxed text-muted">
                {ready
                  ? 'All required fields approved. The mapping is ready to lock.'
                  : 'Approve every required field to unlock the final approval.'}
              </p>
            </div>

            <Tip
              side="top"
              label={
                ready
                  ? 'Locks the mapping and starts the scoring run'
                  : 'Approve all required fields first to keep every score traceable to vetted data'
              }
            >
              <div className="w-full">
                <Button
                  className="w-full"
                  size="lg"
                  disabled={!ready}
                  status={status}
                  shine={ready && status === 'idle'}
                  onClick={onFinalApprove}
                  key={ready ? 'enabled' : 'disabled'}
                >
                  {status === 'idle' && (
                    <>
                      <Lock className={cn('h-4 w-4', ready && 'hidden')} aria-hidden />
                      Approve mapping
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
                Ready: you can approve the mapping now.
              </motion.p>
            )}

            <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted">
              Optional fields (preferred language, transport flags) can stay pending; they only
              shape outreach logistics, never the score.
            </p>
          </div>

          <div className="rounded-card border border-border bg-surface p-6 shadow-card dark:shadow-none">
            <h2 className="font-heading text-base font-semibold">Value rules: encounter_type</h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              <li className="flex items-center justify-between rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm">
                <code className="font-mono text-xs text-foreground">inpatient</code>
                <code className="font-mono text-xs font-semibold text-accent-strong dark:text-accent">INPATIENT</code>
              </li>
              <li className="flex items-center justify-between rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm">
                <code className="font-mono text-xs text-foreground">emergency</code>
                <code className="font-mono text-xs font-semibold text-accent-strong dark:text-accent">ED</code>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface-2/60 px-3.5 py-2 text-sm">
                <code className="shrink-0 whitespace-nowrap font-mono text-xs text-muted">[SOURCE VALUE]</code>
                <Select value={customRule} onValueChange={setCustomRule}>
                  <SelectTrigger className="h-8 w-32 text-xs" aria-label="Choose encounter type target">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INPATIENT">INPATIENT</SelectItem>
                    <SelectItem value="ED">ED</SelectItem>
                    <SelectItem value="OUTPATIENT">OUTPATIENT</SelectItem>
                  </SelectContent>
                </Select>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
