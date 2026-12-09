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
import { FloatingCardStack } from '@/components/marketing/FloatingCardStack'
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
    text: 'Drop in a claims or clinical extract as CSV. Validation runs immediately and shows what passed.',
  },
  {
    icon: ClipboardCheck,
    title: 'Map and approve',
    text: 'Your data engineer maps source columns to model fields and approves each required field.',
  },
  {
    icon: Gauge,
    title: 'Score and explain',
    text: 'The model scores members and produces reasons, so every number is traceable to an approved field.',
  },
  {
    icon: Users,
    title: 'Work the list',
    text: 'Care managers get a ranked worklist with reasons, notes, and outreach tracking.',
  },
]

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Evidence first',
    text: 'Every score ships with the reasons behind it, mapped to fields your team approved. No black box.',
  },
  {
    icon: LineChart,
    title: 'Calibrated and explainable',
    text: 'Risk tiers and reason weights are checked against observed outcomes and reviewed with your team.',
  },
  {
    icon: Waypoints,
    title: 'Fast onboarding',
    text: 'Designed to go from upload to first worklist in about a day. Timelines will be measured in a pilot, not proven.',
  },
  {
    icon: Users,
    title: 'Human in the loop',
    text: 'Your people approve mappings, review reasons, and decide who actually gets outreach.',
  },
]

function scrollTo(href: string) {
  document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Public gateway page: hero, how-it-works, features, evidence, closing CTA, footer. */
export function GatewayPage() {
  const { user } = useSession()

  return (
    <div className="min-h-dvh">
      <GatewayTopBar />

      <main>
        {/* Hero */}
        <section className="px-4 pb-16 pt-32 sm:pt-40" aria-labelledby="hero-title">
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
            <div className="text-center lg:text-left">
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
                  className="mt-5 font-heading text-[clamp(2.4rem,6.5vw,3.4rem)] font-bold leading-[1.08] tracking-tight"
                >
                  Know who needs care before they are admitted
                </h1>
              </motion.div>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted lg:mx-0"
              >
                RiskLens ranks your members by near-term hospitalisation risk and explains every
                score with reasons your own data team approved, so outreach starts weeks earlier.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
                className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
              >
                {user ? (
                  <Link to={homeFor(user.role)} className={cn(buttonVariants({ size: 'lg' }))}>
                    Open the app
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className={cn(buttonVariants({ size: 'lg' }), 'group')}>
                      Create account
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
                    </Link>
                    <button
                      type="button"
                      onClick={() => scrollTo('#how')}
                      className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }))}
                    >
                      See how it works
                    </button>
                  </>
                )}
              </motion.div>
              <p className="mt-5 text-xs font-medium text-muted">
                Demo build: everything shown is sample data, not real results.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <FloatingCardStack />
              <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
                <div className="rounded-control border border-border bg-surface p-3.5 shadow-card dark:shadow-none">
                  <p className="text-[11px] font-semibold text-muted">Reasons</p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">Shown for every member</p>
                </div>
                <div className="rounded-control border border-border bg-surface p-3.5 shadow-card dark:shadow-none">
                  <p className="text-[11px] font-semibold text-muted">Checked against</p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">A simple baseline</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Key assurances strip */}
        <section className="px-4 py-8" aria-label="Core assurances">
          <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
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
                <div className="h-full rounded-card border border-border bg-surface p-6 shadow-card dark:shadow-none">
                  <h2 className="font-heading text-base font-semibold text-foreground">{item.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-28 px-4 py-16 sm:py-20" aria-labelledby="how-title">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <h2 id="how-title" className="text-center font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                How it works
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-muted">
                Four steps, one responsible owner each, nothing automated that a human hasn’t approved.
              </p>
            </Reveal>
            <div className="relative mt-12">
              {/* Connecting line draws between steps on scroll */}
              <div aria-hidden className="absolute left-0 right-0 top-7 hidden h-0.5 bg-border md:block">
                <motion.div
                  className="h-full origin-left bg-accent/50"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, margin: '-80px' }}
                  transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
                />
              </div>
              <div className="grid gap-8 md:grid-cols-4 md:gap-5">
                {STEPS.map((step, i) => (
                  <Reveal key={step.title} index={i} className="relative">
                    <StepCard index={i + 1} {...step} />
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-28 px-4 py-16 sm:py-20" aria-labelledby="features-title">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <h2 id="features-title" className="text-center font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                Why care teams trust it
              </h2>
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
        <div className="mx-auto max-w-6xl px-4">
          <Reveal>
            <EvidenceBlock />
          </Reveal>
        </div>

        {/* Closing CTA: Midnight Navy high-contrast dark section */}
        <section className="px-4 py-16 sm:py-24" aria-labelledby="closing-title">
          <div className="mx-auto max-w-3xl rounded-card border border-border/20 bg-navy p-8 text-center text-white shadow-card sm:p-12 dark:border-border dark:bg-surface dark:shadow-none">
            <Reveal>
              <h2 id="closing-title" className="font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Start with the members who need the most care
              </h2>
              <p className="mt-3 inline-flex items-center rounded-full border border-gold/35 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-light">
                Pilot-ready workflow
              </p>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-white/80">
                Bring one dataset, approve the mapping, and hand your care managers a ranked,
                explainable list the same day, in a pilot setting.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/register"
                  className={cn(
                    buttonVariants({ size: 'lg' }),
                    'group dark:bg-accent dark:text-navy dark:hover:bg-accent-strong',
                  )}
                >
                  Create account
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center justify-center rounded-control border border-white/25 bg-white/10 px-6 text-base font-semibold text-white transition-colors hover:border-primary hover:bg-white/15 dark:border-border dark:bg-surface-2 dark:hover:border-accent dark:hover:bg-surface-2/80"
                >
                  Sign in
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
          <div className="flex flex-col gap-2">
            <Logo />
            <p className="text-xs text-muted">Sample data, not real results. No PHI in this build.</p>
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
              onClick={() => toast.info('[TERMS]: placeholder link, undecided content')}
              className="h-11 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              [TERMS]
            </button>
            <button
              type="button"
              onClick={() => toast.info('[PRIVACY NOTICE]: placeholder link, undecided content')}
              className="h-11 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              [PRIVACY NOTICE]
            </button>
            <span className="px-2 text-sm text-muted">© 2026 [ORGANISATION NAME]</span>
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
    <div className="rounded-card border border-border bg-surface p-5 shadow-card transition-[border-color,box-shadow] hover:border-accent/40 hover:shadow-card-hover dark:shadow-none dark:hover:border-accent/40">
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
