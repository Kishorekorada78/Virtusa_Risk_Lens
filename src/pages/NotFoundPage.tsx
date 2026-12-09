import { Link } from 'react-router-dom'
import { PageTransition } from '@/components/common/PageTransition'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function NotFoundPage() {
  return (
    <PageTransition className="flex min-h-dvh items-center justify-center px-4">
      <div className="max-w-md rounded-card border border-border bg-surface p-8 text-center shadow-card dark:shadow-none">
        <p className="font-heading text-5xl font-bold text-accent">404</p>
        <h1 className="mt-3 font-heading text-xl font-bold">Page not found</h1>
        <p className="mt-2 text-sm text-muted">
          The page you’re looking for doesn’t exist or moved. Try the gateway or your workspace home.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/" className={cn(buttonVariants({ variant: 'secondary' }))}>
            Gateway
          </Link>
          <Link to="/home" className={cn(buttonVariants())}>
            Open app
          </Link>
        </div>
      </div>
    </PageTransition>
  )
}
