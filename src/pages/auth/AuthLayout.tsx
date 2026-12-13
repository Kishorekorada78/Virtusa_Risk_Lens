import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { EASE } from '@/lib/motion'

export function AuthLayout({
  background,
  children,
}: {
  background: 'login' | 'register'
  children: ReactNode
}) {
  const reduceMotion = useReducedMotion()

  return (
    <div className={`auth-page auth-page--${background} min-h-dvh px-4 py-5 sm:px-8 sm:py-7`}>
      <header className="auth-topbar gateway-nav-glass mx-auto flex h-14 w-full max-w-6xl items-center justify-between rounded-full border px-4 sm:px-5">
        <Logo />
        <Link
          to="/"
          className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2/70"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          <span>Back to gateway</span>
        </Link>
      </header>

      <main className="auth-layout mx-auto flex w-full max-w-6xl justify-center py-5 sm:py-8">
        <motion.section
          initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: EASE }}
          className={`auth-form-panel w-full rounded-[1.5rem] p-5 sm:p-7 ${background === 'login' ? 'max-w-[520px]' : 'max-w-[600px]'}`}
        >
          {children}
        </motion.section>
      </main>
    </div>
  )
}
