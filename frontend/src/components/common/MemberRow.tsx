import { riskStyle } from '@/lib/riskStyle'
import { Link } from 'react-router-dom'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { TierChip } from '@/components/common/TierChip'
import { ScoreBar } from '@/components/common/ScoreBar'
import { initialsOf } from '@/lib/format'
import type { Member, MemberDetail } from '@/types/domain'
import { cn } from '@/lib/utils'
import { clinicalReasonLabel } from '@/lib/clinicalLanguage'

/** Compact member row used in worklist previews and floating sample cards. */
export function MemberRow({
  member,
  topReasons = 1,
  asLink = true,
  className,
}: {
  member: Member | MemberDetail
  topReasons?: number
  asLink?: boolean
  className?: string
}) {
  const reason = member.reasons?.[0]
  const body = (
    <>
      <Avatar>
        <AvatarFallback>{initialsOf(member.id)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">{member.id}<span className="block text-xs font-normal text-muted">{member.reportedConditions}</span></span>
          <TierChip tier={member.tier} score={member.riskScore} />
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <ScoreBar tier={member.tier} score={member.riskScore} className="max-w-40 flex-1" />
          <span className={`text-xs font-bold tabular-nums ${riskStyle(member.tier, member.riskScore).ink}`}>{member.riskScore}</span>
        </div>
        {reason && topReasons > 0 && (
          <p className="mt-1.5 truncate text-xs text-muted">
            {reason.direction === 'raises' ? 'Increases score: ' : 'Decreases score: '}
            {clinicalReasonLabel(reason.label)}
          </p>
        )}
      </div>
    </>
  )

  const classes = cn(
    'flex items-center gap-3 rounded-control p-2 -mx-2 transition-colors',
    asLink && 'hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
    className,
  )

  if (asLink) {
    return (
      <Link to={`/member/${member.id}`} className={classes}>
        {body}
      </Link>
    )
  }
  return <div className={classes}>{body}</div>
}
