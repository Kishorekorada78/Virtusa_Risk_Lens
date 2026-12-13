import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, CalendarDays, Phone } from 'lucide-react'
import { PageTransition } from '@/components/common/PageTransition'
import { PageHeader } from '@/components/common/PageHeader'
import { TierChip } from '@/components/common/TierChip'
import { ProgressRing } from '@/components/common/ProgressRing'
import { ReasonBars } from '@/components/common/ReasonBars'
import { ErrorState, getErrorMessage } from '@/components/common/QueryState'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button, type ButtonStatus } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { IS_MOCK_MODE } from '@/services/api'
import {
  useAddNote,
  useAssignOutreach,
  useCareManagers,
  useMarkReviewed,
  useMember,
} from '@/services/api/hooks'
import { formatDate, initialsOf } from '@/lib/format'

function OutreachForm({ memberId }: { memberId: string }) {
  const assign = useAssignOutreach()
  const { data: careManagers, isLoading: loadingManagers, isError: managersError } = useCareManagers()
  const [owner, setOwner] = useState('')
  const [due, setDue] = useState('')

  useEffect(() => {
    if (!owner && careManagers?.length) {
      setOwner(careManagers[0])
    }
  }, [careManagers, owner])

  if (loadingManagers) {
    return <Skeleton className="h-24 w-full rounded-control" />
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!owner.trim()) {
          toast.error('Select or enter a care manager.')
          return
        }
        if (!due) {
          toast.error('Pick a due date for the outreach visit or call.')
          return
        }
        assign.mutate(
          { id: memberId, plan: { owner: owner.trim(), dueDate: due, channel: 'phone' } },
          {
            onSuccess: () =>
              toast.success(`Outreach assigned to ${owner.trim()}${IS_MOCK_MODE ? ' (sample)' : ''}.`),
            onError: (err) => toast.error(getErrorMessage(err, 'Could not assign outreach.')),
          },
        )
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="outreach-owner">Assign to</Label>
          {careManagers && careManagers.length > 0 ? (
            <Select value={owner} onValueChange={setOwner}>
              <SelectTrigger id="outreach-owner" aria-label="Assign outreach to">
                <SelectValue placeholder="Choose care manager" />
              </SelectTrigger>
              <SelectContent>
                {careManagers.map((cm) => (
                  <SelectItem key={cm} value={cm}>
                    {cm}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              id="outreach-owner"
              placeholder={managersError ? 'Enter assignee name' : 'No care managers listed'}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="outreach-due">Due date</Label>
          <Input
            id="outreach-due"
            type="date"
            value={due}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDue(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" variant="secondary" disabled={assign.isPending}>
        <CalendarDays className="h-4 w-4" aria-hidden />
        {assign.isPending ? 'Assigning…' : 'Assign outreach call'}
      </Button>
    </form>
  )
}

function NoteForm({ memberId }: { memberId: string }) {
  const addNote = useAddNote()
  const [body, setBody] = useState('')

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!body.trim()) {
          toast.error('Write a note first.')
          return
        }
        addNote.mutate(
          { id: memberId, body: body.trim() },
          {
            onSuccess: () => {
              toast.success(`Note saved${IS_MOCK_MODE ? ' (sample)' : ''}.`)
              setBody('')
            },
            onError: (err) => toast.error(getErrorMessage(err, 'Could not save note.')),
          },
        )
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="member-note">Note</Label>
        <Textarea
          id="member-note"
          placeholder="Context for the next touchpoint — avoids clinical judgments, sticks to observations"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      <Button type="submit" variant="secondary" disabled={addNote.isPending}>
        {addNote.isPending ? 'Saving…' : 'Save note'}
      </Button>
    </form>
  )
}

/** Member detail: score, tier, reasons (raises/lowers), summary, assign outreach, note, mark reviewed. */
export function MemberPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: member, isLoading, isError, error, refetch, isFetching } = useMember(id)
  const markReviewed = useMarkReviewed()
  const [reviewStatus, setReviewStatus] = useState<ButtonStatus>('idle')

  if (isLoading) {
    return (
      <PageTransition>
        <Skeleton className="h-8 w-40" />
        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-64 rounded-card lg:col-span-8" />
          <Skeleton className="h-64 rounded-card lg:col-span-4" />
        </div>
      </PageTransition>
    )
  }

  if (isError || !member) {
    return (
      <PageTransition>
        <button
          type="button"
          onClick={() => navigate('/worklist')}
          className="mb-4 inline-flex h-11 items-center gap-2 rounded-control px-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to worklist
        </button>
        <ErrorState
          title="Could not load member details"
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      </PageTransition>
    )
  }

  const horizon = member.predictionHorizon ?? '12 months'
  const showSample = IS_MOCK_MODE || member.dataSource === 'sample'

  return (
    <PageTransition>
      <button
        type="button"
        onClick={() => navigate('/worklist')}
        className="mb-4 inline-flex h-11 items-center gap-2 rounded-control px-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to worklist
      </button>

      <PageHeader
        title={`Member ${member.id}`}
        description={`${member.ageBand}, ${member.visitCount90d} ED/urgent visits in 90 days, ${member.chronicCount} chronic conditions on file`}
        dataSource={member.dataSource}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Score + reasons */}
        <div className="flex flex-col gap-5 lg:col-span-8">
          <div className="card-surface p-6">
            <div className="flex flex-wrap items-center gap-6">
              <ProgressRing
                value={member.riskScore / 100}
                size={132}
                strokeWidth={11}
                label={`Risk score ${member.riskScore} of 100${showSample ? ' (sample)' : ''}`}
              >
                <div className="flex flex-col items-center">
                  <span className="font-heading text-3xl font-bold tabular-nums">{member.riskScore}</span>
                  <span className="text-[11px] font-medium text-muted">
                    Risk score
                  </span>
                </div>
              </ProgressRing>
              <div className="flex flex-col items-start gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <TierChip tier={member.tier} />
                  {member.rank && member.cohortTotal && (
                    <span className="text-xs font-medium text-muted">
                      Rank {member.rank} of {member.cohortTotal}
                    </span>
                  )}
                  <Badge variant="neutral">Horizon: {horizon}</Badge>
                  {member.modelVersion && <Badge variant="outline">{member.modelVersion}</Badge>}
                </div>
                <p className="max-w-sm text-sm leading-relaxed text-muted">
                  Model-estimated risk of hospitalisation in the next {horizon}.
                  {showSample ? ' Sample output, not real results.' : ''}
                </p>
                <p className="text-xs text-muted">
                  Last reviewed: {formatDate(member.lastReviewedAt)}
                  {member.assignedTo ? ` · Care manager: ${member.assignedTo}` : ' · Unassigned'}
                </p>
              </div>
            </div>
          </div>

          <div className="card-surface p-6">
            <h2 className="font-heading text-base font-semibold">Why this score</h2>
            <p className="mt-1 text-xs text-muted">
              Reason weights are relative contributions from the model.
              {showSample ? ' Sample data, not real results.' : ''}
            </p>
            <div className="mt-5">
              <ReasonBars reasons={member.reasons} max={8} />
            </div>
            <p className="mt-6 border-t border-border pt-4 text-sm font-medium text-muted">
              Reasons explain the model’s score. They are not a diagnosis.
            </p>
          </div>

          <div className="card-surface p-6">
            <h2 className="font-heading text-base font-semibold">Member summary</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">{member.summary}</p>
          </div>

          {member.notes.length > 0 && (
            <div className="card-surface p-6">
              <h2 className="font-heading text-base font-semibold">Notes</h2>
              <ul className="mt-4 flex flex-col gap-3">
                {member.notes.map((n) => (
                  <li key={n.id} className="rounded-control bg-surface-2 p-3">
                    <p className="text-sm leading-relaxed text-foreground">{n.body}</p>
                    <p className="mt-1.5 text-xs text-muted-strong dark:text-muted">
                      {n.author} · {formatDate(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Actions rail */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="card-surface flex items-center gap-3 p-6">
            <Avatar className="h-12 w-12">
              <AvatarFallback>{initialsOf(member.id)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">{member.id}</p>
              <p className="text-xs text-muted">{showSample ? 'Sample member record' : 'Scored member record'}</p>
            </div>
          </div>

          <div className="card-surface p-6">
            <h2 className="font-heading text-base font-semibold">Member summary</h2>
            <dl className="mt-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm">
                <dt className="text-muted">Age band</dt>
                <dd className="font-semibold text-foreground">{member.ageBand}</dd>
              </div>
              <div className="flex items-center justify-between rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm">
                <dt className="text-muted">ED / urgent visits (90d)</dt>
                <dd className="font-semibold text-foreground">{member.visitCount90d}</dd>
              </div>
              <div className="flex items-center justify-between rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm">
                <dt className="text-muted">Chronic conditions</dt>
                <dd className="font-semibold text-foreground">{member.chronicCount}</dd>
              </div>
            </dl>
          </div>

          <div className="card-panel p-6">
            <h2 className="font-heading text-base font-semibold">Assign outreach</h2>
            {member.outreach ? (
              <p className="mt-3 rounded-control border border-primary/25 bg-mint p-3 text-sm font-medium text-primary-dark dark:border-primary/35 dark:bg-mint dark:text-primary">
                <Phone className="mr-1.5 inline h-4 w-4" aria-hidden />
                Assigned to {member.outreach.owner}, due {formatDate(member.outreach.dueDate)}
              </p>
            ) : (
              <div className="mt-4">
                <OutreachForm memberId={member.id} />
              </div>
            )}
          </div>

          <div className="card-panel p-6">
            <h2 className="font-heading text-base font-semibold">Add a note</h2>
            <div className="mt-4">
              <NoteForm memberId={member.id} />
            </div>
          </div>

          <div className="card-surface p-6">
            <h2 className="font-heading text-base font-semibold">Review</h2>
            <p className="mt-1 text-xs text-muted">
              Marks this member as worked in the current cycle.
            </p>
            <Button
              className="mt-4 w-full"
              status={reviewStatus}
              disabled={reviewStatus !== 'idle'}
              onClick={() => {
                setReviewStatus('loading')
                markReviewed.mutate(member.id, {
                  onSuccess: async () => {
                    setReviewStatus('success')
                    toast.success(`${member.id} marked reviewed${showSample ? ' (sample)' : ''}.`)
                    await new Promise((r) => setTimeout(r, 800))
                    setReviewStatus('idle')
                  },
                  onError: (err) => {
                    setReviewStatus('idle')
                    toast.error(getErrorMessage(err, 'Could not mark member reviewed.'))
                  },
                })
              }}
            >
              {reviewStatus === 'idle' ? 'Mark reviewed' : ''}
            </Button>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
