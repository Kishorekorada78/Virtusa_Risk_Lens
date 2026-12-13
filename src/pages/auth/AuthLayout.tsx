import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, HeartPulse, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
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
      <img
        className="auth-page__image"
        src={background === 'login' ? '/images/auth-login-background.png' : '/images/auth-register-background-new.png'}
        alt=""
        aria-hidden="true"
      />
      <div className="auth-page__wash" aria-hidden="true" />
      <header className="auth-topbar mx-auto flex w-full max-w-6xl items-center">
        <Link
          to="/"
          className="auth-back-link inline-flex h-10 items-center gap-2 rounded-full px-2 text-sm font-semibold text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          <span>Back</span>
        </Link>
      </header>

      <main className="auth-layout mx-auto grid w-full max-w-6xl items-center gap-8 py-3 sm:py-5 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-16">
        <motion.section
          initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: EASE }}
          className={`auth-form-panel w-full rounded-[1.5rem] ${background === 'register' ? 'max-w-[460px] p-4 sm:p-5' : 'max-w-[420px] p-5 sm:p-6'}`}
        >
          {children}
        </motion.section>

        <aside className="auth-side-caption hidden max-w-lg self-end pb-8 lg:block" aria-label="RiskLens care approach">
          <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/30 bg-white/15 text-white shadow-lg backdrop-blur-xl">
            {background === 'login' ? <HeartPulse className="h-5 w-5" aria-hidden /> : <ShieldCheck className="h-5 w-5" aria-hidden />}
          </div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
            {background === 'login' ? 'A clearer view of care' : 'Care teams, connected'}
          </p>
          <h2 className="font-heading text-3xl font-semibold leading-tight text-white drop-shadow-lg">
            {background === 'login' ? 'See what matters. Give every member thoughtful attention.' : 'Build a care workspace around the people you support.'}
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-white/85 drop-shadow-md">
            {background === 'login'
              ? 'Review clear member priorities and the reasons behind them, with your care team guiding every next step.'
              : 'Bring your care and data teams together around reviewed information, clear explanations, and timely follow-up.'}
          </p>
        </aside>
      </main>
    </div>
  )
}
