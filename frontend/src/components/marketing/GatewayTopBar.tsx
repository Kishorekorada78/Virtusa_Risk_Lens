import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { buttonVariants } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useSession, homeFor } from '@/services/session'
import { cn } from '@/lib/utils'

const SECTIONS = [
  { href: '#how', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#evidence', label: 'Evidence' },
]

/** Floating rounded top bar for the gateway page + mobile sheet menu. */
export function GatewayTopBar() {
  const { user } = useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const currentY = window.scrollY
      setScrolled(currentY > 12)
      const hero = document.querySelector<HTMLElement>('[data-gateway-bg="hero"]')
      setHidden(!hero || hero.getBoundingClientRect().bottom <= 80)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const jump = (href: string) => {
    setMenuOpen(false)
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <motion.header
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: hidden ? -110 : 0, opacity: hidden ? 0 : 1 }}
        transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
        aria-hidden={hidden}
        style={{ pointerEvents: hidden ? 'none' : 'auto', visibility: hidden ? 'hidden' : 'visible' }}
        className={cn(
          'gateway-nav-glass fixed inset-x-0 top-3 z-40 mx-auto flex h-14 max-w-5xl items-center gap-1 rounded-full border px-3 transition-[background-color,border-color,box-shadow] duration-300 sm:top-4 sm:px-4',
          scrolled ? 'shadow-card' : 'shadow-none',
        )}
      >
        <Logo className="mr-2" />
        <nav aria-label="Marketing" className="hidden items-center md:flex">
          {SECTIONS.map((s) => (
            <button
              key={s.href}
              type="button"
              onClick={() => jump(s.href)}
              className="h-10 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              {s.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle compact />
          {user ? (
            <Link to={homeFor(user.role)} className={cn(buttonVariants({ size: 'sm' }), 'hidden sm:inline-flex')}>
              Open app
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2 sm:inline-flex"
              >
                Sign in
              </Link>
              <Link to="/register" className={cn(buttonVariants({ size: 'sm' }), 'hidden sm:inline-flex')}>
                Create account
              </Link>
            </>
          )}
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-surface-2 md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </motion.header>

      <AnimatePresence>
        {menuOpen && (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetContent className="gateway-glass items-start">
              <SheetTitle className="flex items-center gap-2">
                <Logo /> <X className="ml-auto h-5 w-5 text-muted" aria-hidden />
              </SheetTitle>
              <nav aria-label="Marketing" className="flex w-full flex-col gap-1">
                {SECTIONS.map((s) => (
                  <button
                    key={s.href}
                    type="button"
                    onClick={() => jump(s.href)}
                    className="flex h-12 w-full items-center rounded-control px-2 text-left text-base font-semibold hover:bg-surface-2"
                  >
                    {s.label}
                  </button>
                ))}
              </nav>
              <div className="mt-4 flex w-full flex-col gap-3">
                <Link to="/login" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
                  Sign in
                </Link>
                <Link to="/register" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
                  Create account
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        )}
      </AnimatePresence>
    </>
  )
}
