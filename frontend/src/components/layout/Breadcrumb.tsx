import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'
import { homeFor, useSession } from '@/services/session'

/** Breadcrumb derived from the current route. */
export function Breadcrumb() {
  const { pathname } = useLocation()
  const { user } = useSession()
  const rootPath = user ? homeFor(user.role) : '/home'
  const rootLabel = user?.role === 'data_engineer' ? 'Upload data' : 'Home'

  const crumbs: { label: string; to?: string }[] = []
  if (pathname === '/' || pathname === '') {
    crumbs.push({ label: rootLabel })
  } else {
    if (pathname !== rootPath) crumbs.push({ label: rootLabel, to: rootPath })
    if (pathname === '/home') crumbs.push({ label: 'Home' })
    else if (pathname.startsWith('/upload')) crumbs.push({ label: 'Upload data' })
    else if (pathname.startsWith('/mapping')) crumbs.push({ label: 'Mapping approval' })
    else if (pathname.startsWith('/worklist')) crumbs.push({ label: 'Worklist' })
    else if (pathname.startsWith('/members')) crumbs.push({ label: 'Member reasons' })
    else if (pathname.startsWith('/evidence')) crumbs.push({ label: 'Evidence report' })
    else if (pathname.startsWith('/audit')) crumbs.push({ label: 'Audit log' })
    else if (pathname.startsWith('/member/')) {
      const id = pathname.split('/')[2]
      crumbs.push({ label: 'Member reasons', to: '/members' }, { label: `Member ${id}` })
    } else crumbs.push({ label: pathname })
  }

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1 overflow-hidden">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        <li aria-hidden className="hidden shrink-0 items-center sm:flex">
          <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-accent-soft text-accent-strong dark:text-accent">
            <Home className="h-4 w-4" />
          </span>
        </li>
        {crumbs.map((crumb, i) => (
          <Fragment key={`${crumb.label}-${i}`}>
            {i > 0 && (
              <li aria-hidden className="hidden shrink-0 sm:list-item">
                <ChevronRight className="h-3.5 w-3.5 text-muted" />
              </li>
            )}
            <li className={crumb.to ? 'hidden min-w-0 shrink-0 sm:list-item' : 'min-w-0 flex-1 sm:flex-initial'}>
              {crumb.to ? (
                <Link
                  to={crumb.to}
                  className="block truncate rounded-sm text-muted transition-colors hover:text-foreground"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current="page" className="block truncate font-semibold text-foreground">
                  {crumb.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
