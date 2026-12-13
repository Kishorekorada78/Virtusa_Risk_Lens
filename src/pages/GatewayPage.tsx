import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  ClipboardCheck,
  FileUp,
  Gauge,
  LineChart,
  ShieldCheck,
  Users,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { GatewayTopBar } from '@/components/marketing/GatewayTopBar'
import { GatewayBackground } from '@/components/marketing/GatewayBackground'
import { EvidenceBlock } from '@/components/marketing/EvidenceBlock'
import { FeatureCard } from '@/components/common/FeatureCard'
import { Reveal } from '@/components/common/Reveal'
import { PageTransition } from '@/components/common/PageTransition'
import { Logo } from '@/components/common/Logo'
import { buttonVariants } from '@/components/ui/button'
import { toast } from 'sonner'
import { useSession, homeFor } from '@/services/session'
import { cn } from '@/lib/utils'

const STEPS = [
  {
    icon: FileUp,
    title: 'Upload',
    text: 'Start with a claims or clinical CSV. The system checks required fields, dates, duplicates, and missing values before it is saved.',
  },
  {
    icon: ClipboardCheck,
    title: 'Map and approve',
    text: 'A data engineer maps source columns to the approved model fields. Your team reviews and confirms the mapping before scoring.',
  },
  {
    icon: Gauge,
    title: 'Score and explain',
    text: 'Members are ranked by near-term risk. Each score includes the contributing reasons, linked to fields your team approved.',
  },
  {
    icon: Users,
    title: 'Work the list',
    text: 'Care managers review a prioritized worklist, add notes, and track outreach while people remain responsible for care decisions.',
  },
]

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Evidence first',
    text: 'Every score includes the factors that influenced it, tied to the source fields your team reviewed. Teams can inspect the rationale before acting.',
  },
  {
    icon: LineChart,
    title: 'Calibrated and explainable',
    text: 'Risk tiers and reason weights are checked against observed outcomes and reviewed with your team. Scores support prioritization; they are not a diagnosis.',
  },
  {
    icon: Waypoints,
    title: 'Fast onboarding',
    text: 'A guided CSV upload and mapping review help teams get oriented quickly. Setup time depends on data quality and your organization’s approval process.',
  },
  {
    icon: Users,
    title: 'Human in the loop',
    text: 'Your team approves every mapping, reviews the score explanations, and decides who receives outreach. The model does not contact members or make care decisions.',
  },
]

function scrollTo(href: string) {
  document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Public gateway page: hero, how-it-works, features, evidence, closing CTA, footer. */
export function GatewayPage() {
  const { user } = useSession()

  return (
    <div className="gateway-page relative isolate min-h-dvh">
      <GatewayBackground />
      <GatewayTopBar />

      <main>
        {/* Hero */}
        <section data-gateway-bg="hero" className="gateway-hero relative isolate flex min-h-[520px] items-center overflow-hidden px-4 pb-16 pt-32 sm:min-h-[580px] sm:pt-36" aria-labelledby="hero-title">
          <div className="relative z-10 mx-auto w-full max-w-6xl">
            <div className="max-w-2xl text-left">
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
                className="inline-flex items-center rounded-full border border-primary/25 bg-mint px-3.5 py-1.5 text-xs font-semibold text-primary-dark dark:border-accent/30 dark:bg-accent-soft dark:text-accent"
              >
                Hospitalisation-risk scoring for care teams
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <h1
                  id="hero-title"
                  className="mt-5 font-heading text-[clamp(2.35rem,4.6vw,3.75rem)] font-bold leading-[1.08] tracking-tight"
                >
                  Know who needs care before they are admitted
                </h1>
              </motion.div>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg"
              >
                RiskLens ranks your members by near-term hospitalisation risk and explains every
                score with reasons your own data team approved, so outreach starts weeks earlier.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
                className="mt-8 flex flex-wrap items-center justify-start gap-3"
              >
                {user ? (
                  <Link to={homeFor(user.role)} className={cn(buttonVariants({ size: 'lg' }), 'gateway-glass-button gateway-glass-button--primary rounded-full')}>
                    Open the app
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className={cn(buttonVariants({ size: 'lg' }), 'gateway-glass-button gateway-glass-button--primary group rounded-full')}>
                      Create account
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
                    </Link>
                    <Link to="/login" className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'gateway-glass-button gateway-glass-button--secondary rounded-full')}>
                      Sign in
                    </Link>
                  </>
                )}
              </motion.div>
              <p className="mt-5 text-xs font-medium text-muted">
                Human reviewed · Clear explanations · Built for care teams
              </p>
            </div>
          </div>
        </section>

        {/* Key assurances strip */}
        <section className="gateway-content-section gateway-content-section--assurances px-4 py-10 sm:py-14" aria-label="Core assurances">
          <div className="relative z-10 mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
            {[
              {
                title: 'Calibrated scores',
                text: 'A score of 20% means about 20% of such members are really hospitalised.',
              },
              {
                title: 'Reasons you can check',
                text: "See what pushed each member's score up or down before you act.",
              },
              {
                title: 'A person stays in control',
                text: 'Someone approves every data mapping and reviews every alert.',
              },
            ].map((item, i) => (
              <Reveal key={item.title} index={i}>
                <div className="gateway-glass card-surface h-full p-6">
                  <h2 className="font-heading text-base font-semibold text-foreground">{item.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="gateway-content-section gateway-content-section--how scroll-mt-28 px-4 py-16 sm:py-20" aria-labelledby="how-title">
          <div className="relative z-10 mx-auto max-w-6xl">
            <Reveal>
              <h2 id="how-title" className="text-center font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                How it works
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-muted">
                From a validated data file to a reviewed worklist, with a clear owner and approval point at every step.
              </p>
            </Reveal>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <Reveal key={step.title} index={i}>
                  <StepCard index={i + 1} {...step} />
                </Reveal>
              ))}
            </div>
            <Reveal>
              <div className="gateway-glass card-surface mx-auto mt-7 max-w-4xl rounded-2xl px-5 py-4 text-center text-sm leading-relaxed text-muted sm:px-7">
                <span className="font-semibold text-foreground">A practical handoff:</span> data teams validate and approve the inputs; care teams receive an explainable priority list and choose the next action.
              </div>
            </Reveal>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="gateway-content-section gateway-content-section--features scroll-mt-28 px-4 py-16 sm:py-20" aria-labelledby="features-title">
          <div className="relative z-10 mx-auto max-w-6xl">
            <Reveal>
              <h2 id="features-title" className="text-center font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                Why care teams trust it
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-muted">
                RiskLens is designed to make prioritization easier to review, explain, and govern across care and data teams.
              </p>
            </Reveal>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f, i) => (
                <Reveal key={f.title} index={i}>
                  <FeatureCard {...f} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Evidence */}
        <div className="gateway-content-section gateway-content-section--evidence px-4">
          <Reveal>
            <EvidenceBlock />
          </Reveal>
        </div>

        {/* Closing CTA */}
        <section className="gateway-content-section gateway-content-section--closing px-4 py-16 sm:py-24" aria-labelledby="closing-title">
          <div className="gateway-glass relative z-10 mx-auto grid max-w-6xl items-center gap-8 rounded-card p-5 shadow-card sm:p-8 lg:grid-cols-[1.05fr_0.95fr]">
            <Reveal>
              <div className="text-center lg:text-left">
                <h2 id="closing-title" className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Start with the members who need the most care
                </h2>
                <p className="mt-3 inline-flex items-center rounded-full border border-gold/35 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-text">
                  Pilot-ready
                </p>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
                  Bring one dataset, approve the mapping, and hand your care managers a ranked,
                  explainable list the same day, in a pilot setting.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link
                  to="/register"
                  className={cn(
                    buttonVariants({ size: 'lg' }),
                    'group',
                  )}
                >
                  Create account
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
                </Link>
                <Link
                  to="/login"
                  className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }))}
                >
                  Sign in
                </Link>
                </div>
              </div>
            </Reveal>
            <figure className="gateway-image-frame overflow-hidden rounded-2xl border border-border p-2">
              <img
                src="/images/auth-register-background.jpg"
                alt="A care team reviewing a member’s care plan together"
                className="aspect-video w-full rounded-xl object-contain"
                loading="lazy"
              />
            </figure>
          </div>
        </section>
      </main>

      <footer className="gateway-glass border-t border-border px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
          <div className="flex flex-col gap-2">
            <Logo />
            <p className="text-xs text-muted">Explainable hospitalisation-risk scoring for care teams.</p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-2">
            {['How it works', 'Features', 'Evidence'].map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => scrollTo(['#how', '#features', '#evidence'][i])}
                className="h-11 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => toast.info('Terms of Use are governed by your organization workspace agreement.')}
              className="h-11 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              Terms of Use
            </button>
            <button
              type="button"
              onClick={() => toast.info('Access is enforced via role-based Spring Security sessions and organization isolation.')}
              className="h-11 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              Privacy &amp; Security
            </button>
            <span className="px-2 text-sm text-muted">© 2026 RiskLens</span>
          </nav>
        </div>
      </footer>
    </div>
  )
}

function StepCard({
  index,
  icon: Icon,
  title,
  text,
}: {
  index: number
  icon: LucideIcon
  title: string
  text: string
}) {
  return (
    <div className="gateway-glass card-surface p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft font-heading text-sm font-bold text-accent-strong dark:text-accent">
          {index}
        </span>
        <span className="flex h-11 w-11 items-center justify-center rounded-control bg-surface-2 text-muted-strong dark:text-muted">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      </div>
      <h3 className="mt-4 font-heading text-base font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
    </div>
  )
}
