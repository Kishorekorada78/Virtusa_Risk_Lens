import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { AuthLayout } from '@/pages/auth/AuthLayout'
import { RoleSelector } from '@/components/common/RoleSelector'
import { getErrorMessage } from '@/components/common/QueryState'
import { Button, type ButtonStatus } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { IS_MOCK_MODE } from '@/services/api'
import { useSession } from '@/services/session'
import { engineerExample, passwordStrength, registerSchema, strengthLabels, type RegisterValues } from '@/lib/validators'
import { EASE } from '@/lib/motion'
import type { Role } from '@/types/domain'
import { cn } from '@/lib/utils'

const STRENGTH_SCALE = [0.12, 0.4, 0.68, 1]

/** Account creation. Uses /api/auth/register in HTTP mode and sample session in mock mode. */
export function RegisterPage() {
  const { signUp } = useSession()
  const [status, setStatus] = useState<ButtonStatus>('idle')
  const [registeredName, setRegisteredName] = useState<string | null>(null)
  const [registeredRole, setRegisteredRole] = useState<Role>('care_manager')
  const [requestPending, setRequestPending] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    trigger,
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
    if (IS_MOCK_MODE) {
      await new Promise((r) => setTimeout(r, 800))
      setStatus('success')
      setRegisteredName(values.fullName)
      setRegisteredRole(values.role)
      setRequestPending(values.role === 'care_manager')
      return
    }

    try {
      const registered = await signUp({
        fullName: values.fullName,
        email: values.email,
        organisation: values.organisation,
        password: values.password,
        role: values.role,
      })
      setStatus('success')
      setRegisteredName(values.fullName)
      setRegisteredRole(registered.role)
      setRequestPending(registered.role === 'care_manager')
    } catch (err) {
      setStatus('idle')
      const message = getErrorMessage(err, 'Could not create account.')
      if (values.role === 'data_engineer' && message.includes('already has a Data Engineer')) {
        const blocked = 'Registration blocked. This organisation already has a Data Engineer.'
        setError('organisation', { type: 'server', message: blocked }, { shouldFocus: true })
        toast.error(blocked)
      } else {
        toast.error(message)
      }
    }
  })

  return (
    <AuthLayout background="register">
      <div className="auth-form-content mx-auto w-full max-w-2xl">
        <>
          {registeredName ? (
            <motion.div
              key="registration-success"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="flex min-h-[420px] flex-col items-center justify-center text-center"
              role="status"
              aria-live="polite"
            >
              <motion.div
                initial={{ scale: 0.6, rotate: -12 }}
                animate={{ scale: [0.6, 1.08, 1], rotate: [-12, 4, 0] }}
                transition={{ duration: 0.6, ease: EASE }}
                className="relative flex h-20 w-20 items-center justify-center rounded-full border border-primary/30 bg-primary/12 text-primary shadow-lg shadow-primary/10"
              >
                <CheckCircle2 className="h-11 w-11" strokeWidth={1.7} aria-hidden />
                <motion.span
                  className="absolute -right-1 -top-1 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-accent shadow-card"
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.2, 1] }}
                  transition={{ delay: 0.24, duration: 0.35, ease: EASE }}
                >
                  <Sparkles className="h-4 w-4" aria-hidden />
                </motion.span>
              </motion.div>
              <p className="mt-7 text-xs font-bold uppercase tracking-[0.16em] text-primary">{requestPending ? 'Request submitted' : 'You’re all set'}</p>
              <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight sm:text-4xl">{requestPending ? 'Awaiting approval' : 'Registration successful'}</h1>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted sm:text-base">
                {requestPending
                  ? `Thanks, ${registeredName}. Your access request has been sent to your organization’s Data Engineer. You can sign in after it is approved.`
                  : `Welcome, ${registeredName}. Your Data Engineer account is ready. Sign in to continue.`}
              </p>
              {!requestPending && <Link
                to="/login"
                state={{ role: registeredRole }}
                className="auth-submit-button mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold text-primary-foreground transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Sign in as {registeredRole === 'data_engineer' ? 'Data engineer' : 'Care manager'}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>}
            </motion.div>
          ) : (
            <motion.div
              key="registration-form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE }}
            >
        <div className="text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-accent">Start your care workspace</p>
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Create your account</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Choose the role that best matches your work. We’ll prepare your care workspace to suit it.
          </p>
        </div>

        <form className="auth-register-form mt-5 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          <RoleSelector
            value={role}
            onChange={(r: Role) => {
              clearErrors('organisation')
              setValue('role', r, { shouldValidate: true })
              if (watch('email') || errors.email) void trigger('email')
            }}
            name="register"
            label="Choose your role"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                autoComplete="name"
                placeholder="Elena Rostova"
                aria-invalid={!!errors.fullName}
                {...register('fullName')}
              />
              {errors.fullName && (
                <p className="text-xs font-medium text-danger">{errors.fullName.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="org">Organisation</Label>
              <Input
                id="org"
                autoComplete="organization"
                placeholder="RiskLens Demo Health Plan"
                aria-invalid={!!errors.organisation}
                {...register('organisation')}
              />
              {errors.organisation && (
                <p role="alert" className="text-xs font-medium text-danger">{errors.organisation.message}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="work-email">Work email</Label>
            <Input
              id="work-email"
              type="email"
              autoComplete="email"
              placeholder={role === 'data_engineer' ? engineerExample : 'name@healthplan.org'}
              aria-invalid={!!errors.email}
              {...register('email')}
            />
            {role === 'data_engineer' && !errors.email && (
              <p className="text-xs text-muted">Use your @dataengineer.com email address.</p>
            )}
            {errors.email && (
              <p className="text-xs font-medium text-danger">{errors.email.message}</p>
            )}
          </div>

          {role === 'data_engineer' && <p className="text-xs text-muted">Each organization can have only one Data Engineer.</p>}
          {role === 'care_manager' && <p className="text-xs text-muted">Enter the same organisation name as your Data Engineer. They will review your request and assign your ward.</p>}

          <div className="flex flex-col gap-1">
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
            <div className="mt-0.5">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Password rule: at least 8 characters</span>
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
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-2">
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

          <div className="flex flex-col gap-1">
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
            <label htmlFor="accept-terms" className="mt-1.5 cursor-pointer text-sm leading-snug text-muted">
              I agree to the{' '}
              <button
                type="button"
                className="font-semibold text-accent underline-offset-4 hover:underline"
                onClick={() => toast.info('Terms of Use are governed by your organization workspace agreement.')}
              >
                Terms of Use
              </button>{' '}
              and the{' '}
              <button
                type="button"
                className="font-semibold text-accent underline-offset-4 hover:underline"
                onClick={() => toast.info('Please contact your organization for details about how account information is handled.')}
              >
                Privacy Policy
              </button>
              .
            </label>
          </div>
          {errors.acceptTerms && (
            <p className="text-xs font-medium text-danger">{errors.acceptTerms.message}</p>
          )}

          <Button type="submit" size="lg" className="auth-submit-button w-full rounded-full" status={status} disabled={status !== 'idle'}>
            {status === 'idle' && (
              <>
                Create account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </>
            )}
          </Button>
        </form>

        <p className="mt-4 text-sm text-muted">
          Already have access?{' '}
          <Link to="/login" className="font-semibold text-accent underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
            </motion.div>
          )}
        </>
      </div>
    </AuthLayout>
  )
}
