import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { AuthLayout } from '@/pages/auth/AuthLayout'
import { RoleSelector } from '@/components/common/RoleSelector'
import { getErrorMessage } from '@/components/common/QueryState'
import { Button, type ButtonStatus } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { IS_MOCK_MODE } from '@/services/api'
import { ApiError } from '@/services/api/http'
import { homeFor, ROLE_LABELS, routesFor, useSession } from '@/services/session'
import { engineerExample, loginSchema, type LoginValues } from '@/lib/validators'
import type { Role } from '@/types/domain'

/** Sign in. Uses Spring Security session auth in HTTP mode and sample session in mock mode. */
export function LoginPage() {
  const { login, logout, signIn } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = location.state as { from?: string; role?: Role } | null
  const [status, setStatus] = useState<ButtonStatus>('idle')
  const [showPassword, setShowPassword] = useState(false)
  const [roleChosen, setRoleChosen] = useState(Boolean(locationState?.role))

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      role: locationState?.role === 'data_engineer' ? 'data_engineer' : 'care_manager',
      email: '',
      password: '',
      keepSignedIn: true,
    },
  })

  const role = watch('role')
  const keepSignedIn = watch('keepSignedIn')

  const resolveRedirect = (userRole: Role) => {
    const from = locationState?.from
    if (from && from !== '/' && routesFor(userRole).some((prefix) => from.startsWith(prefix))) {
      return from
    }
    return homeFor(userRole)
  }

  const onSubmit = handleSubmit(async (values) => {
    setStatus('loading')
    if (IS_MOCK_MODE) {
      await new Promise((r) => setTimeout(r, 700))
      const name = values.email.split('@')[0]?.replace(/[._-]+/g, ' ').trim() || 'Sample user'
      const formatted = name.charAt(0).toUpperCase() + name.slice(1)
      login(
        { name: `${formatted} (sample)`, email: values.email, role: values.role },
        values.keepSignedIn,
      )
      setStatus('success')
      await new Promise((r) => setTimeout(r, 600))
      navigate(resolveRedirect(values.role), { replace: true })
      return
    }

    try {
      const authenticated = await signIn({
        role: values.role,
        email: values.email,
        password: values.password,
        keepSignedIn: values.keepSignedIn,
      })
      if (authenticated.role !== values.role) {
        await logout()
        setStatus('idle')
        toast.error(`This account is set up for ${ROLE_LABELS[authenticated.role]}. Choose that role and try again.`)
        return
      }
      setStatus('success')
      navigate(resolveRedirect(authenticated.role), { replace: true })
    } catch (err) {
      setStatus('idle')
      toast.error(err instanceof ApiError && err.status === 401
        ? 'Sign-in failed. Check your role, registered email and password.'
        : getErrorMessage(err, 'Could not sign in. Please try again.'))
    }
  })

  return (
    <AuthLayout background="login">
      <div className="auth-form-content mx-auto w-full max-w-2xl">
        <div className="text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-accent">Welcome back</p>
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Sign in to RiskLens</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Choose your role, then sign in with the email and password for your care team account.
          </p>
        </div>

        <form className="mt-7 flex flex-col gap-5" onSubmit={onSubmit} noValidate>
          <RoleSelector
            value={role}
            onChange={(r: Role) => {
              setRoleChosen(true)
              setValue('role', r, { shouldValidate: true })
              if (watch('email') || errors.email) void trigger('email')
            }}
            name="login"
            label="Your role"
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              placeholder={role === 'data_engineer' ? engineerExample : 'you@organization.org'}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email', {
                onChange: (event) => {
                  if (roleChosen) return
                  const address = event.target.value.trim().toLowerCase()
                  const suggested = address.endsWith('@dataengineer.com') ? 'data_engineer' : 'care_manager'
                  if (suggested !== role) setValue('role', suggested)
                },
              })}
            />
            {role === 'data_engineer' && !errors.email && (
              <p className="text-xs text-muted">Use your @dataengineer.com email address.</p>
            )}
            {errors.email && (
              <p id="email-error" className="text-xs font-medium text-danger">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <button
                type="button"
                onClick={() =>
                  toast.info(
                    'Contact your organization’s support team for help changing your password.',
                  )
                }
                className="text-xs font-semibold text-accent underline-offset-4 hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                className="pr-12"
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" className="text-xs font-medium text-danger">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="keep-signed-in" className="font-medium text-muted">
              Keep me signed in
            </Label>
            <Switch
              id="keep-signed-in"
              checked={keepSignedIn}
              onCheckedChange={(v) => setValue('keepSignedIn', v)}
              aria-label="Keep me signed in"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="auth-submit-button w-full rounded-full"
            status={status}
            disabled={status !== 'idle'}
          >
            {status === 'idle' && (
              <>
                Sign in
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
              </>
            )}
          </Button>
        </form>

        <p className="mt-6 text-sm text-muted">
          New to RiskLens?{' '}
          <Link to="/register" className="font-semibold text-accent underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
