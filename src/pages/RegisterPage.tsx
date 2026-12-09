import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { AuthLayout } from '@/pages/auth/AuthLayout'
import { Logo } from '@/components/common/Logo'
import { RoleSelector } from '@/components/common/RoleSelector'
import { Button, type ButtonStatus } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { homeFor, useSession } from '@/services/session'
import { passwordStrength, registerSchema, strengthLabels, type RegisterValues } from '@/lib/validators'
import { EASE } from '@/lib/motion'
import type { Role } from '@/types/domain'
import { cn } from '@/lib/utils'

const STRENGTH_SCALE = [0.12, 0.4, 0.68, 1]

/** Account creation. Mock only: creates a sample session for the chosen role. */
export function RegisterPage() {
  const { login } = useSession()
  const navigate = useNavigate()
  const [status, setStatus] = useState<ButtonStatus>('idle')

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'care_manager',
      fullName: '',
      email: '',
      organisation: '',
      password: '',
      confirmPassword: '',
    },
  })

  const role = watch('role')
  const password = watch('password')
  const acceptTerms = watch('acceptTerms')
  const strength = passwordStrength(password ?? '')

  const onSubmit = handleSubmit(async (values) => {
    setStatus('loading')
    await new Promise((r) => setTimeout(r, 800))
    login(
      { name: values.fullName, email: values.email, role: values.role, org: values.organisation },
      true,
    )
    setStatus('success')
    await new Promise((r) => setTimeout(r, 600))
    navigate(homeFor(values.role), { replace: true })
  })

  return (
    <AuthLayout
      title="From approved mappings to a ranked worklist in about a day."
      subtitle="Onboarding is designed for roughly a day and will be measured in a pilot (not proven yet). All demo data is sample data, not real results."
      highlights={[
        'Upload a customer file and approve the mapping',
        'Work a weekly list sized to your capacity',
        'Every approval is recorded in the audit log',
      ]}
    >
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <Link to="/" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Back to gateway
        </Link>
      </div>

      <div className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-8 dark:shadow-none">
        <h1 className="font-heading text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-1.5 text-sm text-muted">
          Sample registration: no email verification, no PHI, nothing leaves your browser.
        </p>

        <form className="mt-6 flex flex-col gap-5" onSubmit={onSubmit} noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                autoComplete="name"
                placeholder="[NAME]"
                aria-invalid={!!errors.fullName}
                {...register('fullName')}
              />
              {errors.fullName && (
                <p className="text-xs font-medium text-danger">{errors.fullName.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="org">Organisation</Label>
              <Input
                id="org"
                autoComplete="organization"
                placeholder="[ORGANISATION NAME]"
                aria-invalid={!!errors.organisation}
                {...register('organisation')}
              />
              {errors.organisation && (
                <p className="text-xs font-medium text-danger">{errors.organisation.message}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="work-email">Work email</Label>
            <Input
              id="work-email"
              type="email"
              autoComplete="email"
              placeholder="[EMAIL]"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs font-medium text-danger">{errors.email.message}</p>
            )}
          </div>

          <RoleSelector
            value={role}
            onChange={(r: Role) => setValue('role', r, { shouldValidate: true })}
            name="register"
            label="Role"
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-password">Password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              {...register('password')}
            />
            {/* Animated strength meter */}
            <div className="mt-1">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Password rule: [PASSWORD RULE]</span>
                {strength > 0 && (
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={strength}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: EASE }}
                      className={cn('font-semibold', strength >= 3 ? 'text-accent' : 'text-muted')}
                    >
                      {strengthLabels[strength - 1]}
                    </motion.span>
                  </AnimatePresence>
                )}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <motion.div
                  className={cn('h-full w-full origin-left rounded-full', strength >= 3 ? 'bg-accent' : 'bg-muted/60')}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: strength > 0 ? STRENGTH_SCALE[strength - 1] : 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                />
              </div>
            </div>
            {errors.password && (
              <p className="text-xs font-medium text-danger">{errors.password.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={!!errors.confirmPassword}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="text-xs font-medium text-danger">{errors.confirmPassword.message}</p>
            )}
          </div>

          <div className="flex items-start gap-1">
            <Checkbox
              id="accept-terms"
              checked={acceptTerms === true}
              onCheckedChange={(v) =>
                setValue('acceptTerms', (v === true) as unknown as true, { shouldValidate: true })
              }
              aria-invalid={!!errors.acceptTerms}
            />
            <label htmlFor="accept-terms" className="mt-2.5 cursor-pointer text-sm leading-snug text-muted">
              I agree to the{' '}
              <button
                type="button"
                className="font-semibold text-accent underline-offset-4 hover:underline"
                onClick={() => toast.info('[TERMS]: placeholder link, undecided content')}
              >
                [TERMS]
              </button>{' '}
              and the{' '}
              <button
                type="button"
                className="font-semibold text-accent underline-offset-4 hover:underline"
                onClick={() => toast.info('[PRIVACY NOTICE]: placeholder link, undecided content')}
              >
                [PRIVACY NOTICE]
              </button>
              .
            </label>
          </div>
          {errors.acceptTerms && (
            <p className="text-xs font-medium text-danger">{errors.acceptTerms.message}</p>
          )}

          <Button type="submit" size="lg" className="w-full" status={status} disabled={status !== 'idle'}>
            {status === 'idle' && (
              <>
                Create account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </>
            )}
          </Button>
        </form>

        <p className="mt-6 text-sm text-muted">
          Already have access?{' '}
          <Link to="/login" className="font-semibold text-accent underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
