import { BriefcaseMedical, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ROLE_LABELS, useSession } from '@/services/session'
import { initialsOfName } from '@/lib/format'

export function ProfilePage() {
  const { user } = useSession()

  if (!user) return null

  const details = [
    { label: 'Full name', value: user.name, Icon: UserRound },
    { label: 'Email address', value: user.email, Icon: Mail },
    { label: 'Role', value: ROLE_LABELS[user.role], Icon: ShieldCheck },
    { label: 'Organisation', value: user.org || 'Not provided', Icon: BriefcaseMedical },
  ]

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader title="Your profile" description="Review the account details for your care workspace." sampleData={false} />

      <section className="card-surface overflow-hidden p-6 sm:p-8" aria-label="Profile details">
        <div className="flex items-center gap-4 border-b border-border/70 pb-6">
          <Avatar className="h-16 w-16">
            <AvatarFallback className="text-lg">{initialsOfName(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="truncate font-heading text-xl font-bold">{user.name}</h2>
            <p className="mt-1 text-sm text-muted">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          {details.map(({ label, value, Icon }) => (
            <div key={label} className="rounded-control border border-border/70 bg-surface-2/45 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                <Icon className="h-4 w-4 text-accent" aria-hidden />
                {label}
              </dt>
              <dd className="mt-2 break-words text-sm font-semibold text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
