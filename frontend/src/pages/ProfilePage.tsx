import { Building2, Mail, ShieldCheck, UserRound } from 'lucide-react'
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
    { label: 'Organisation', value: user.org || 'Not provided', Icon: Building2 },
  ]

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader title="Your profile" description="Review the account details for your care workspace." sampleData={false} />

      <section className="card-surface profile-overview overflow-hidden" aria-label="Account overview">
        <div className="profile-cover" aria-hidden />
        <div className="relative flex flex-wrap items-end gap-4 px-5 pb-6 sm:px-8">
          <Avatar className="profile-avatar h-20 w-20">
            <AvatarFallback className="text-2xl font-semibold">{initialsOfName(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 pb-1">
            <h2 className="break-words font-heading text-2xl font-semibold tracking-tight">{user.name}</h2>
            <p className="mt-1 text-sm text-muted">{ROLE_LABELS[user.role]}</p>
          </div>
          <span className="profile-session ml-auto mb-1 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden /> Signed in
          </span>
        </div>
      </section>

      <section className="card-surface mt-5 p-5 sm:p-8" aria-labelledby="profile-details-title">
        <h2 id="profile-details-title" className="font-heading text-lg font-semibold tracking-tight">Account details</h2>
        <p className="mt-1 text-sm text-muted">Information associated with your workspace account.</p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {details.map(({ label, value, Icon }) => (
            <div key={label} className="profile-detail relative min-w-0 rounded-2xl p-4 pl-[68px]">
              <dt className="text-xs font-medium text-muted">
                <span className="profile-detail-icon absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl" aria-hidden>
                  <Icon className="h-5 w-5" />
                </span>
                {label}
              </dt>
              <dd className="mt-1 break-words text-sm font-semibold text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
