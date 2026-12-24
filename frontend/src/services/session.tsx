import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { IS_MOCK_MODE } from '@/services/api'
import { httpAuth } from '@/services/api/http'
import type { Role, SessionUser } from '@/types/domain'

const STORAGE_KEY = 'risklens.session'

export interface RegisterPayload {
  fullName: string
  email: string
  organisation: string
  password: string
  role: Role
}

interface SessionContextValue {
  user: SessionUser | null
  isLoading: boolean
  login: (user: SessionUser, keepSignedIn: boolean) => void
  signIn: (credentials: { role: Role; email: string; password: string; keepSignedIn: boolean }) => Promise<SessionUser>
  signUp: (payload: RegisterPayload) => Promise<SessionUser>
  logout: () => Promise<void>
  homePath: string
}

const SessionContext = createContext<SessionContextValue | null>(null)

function readStoredUser(): SessionUser | null {
  if (!IS_MOCK_MODE) return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as SessionUser) : null
  } catch {
    return null
  }
}

/** Human-readable label for each application role. */
export const ROLE_LABELS: Record<Role, string> = {
  care_manager: 'Care manager',
  data_engineer: 'Data engineer',
}

/** Home route per role. Data engineers land on Upload; care managers on Home. */
export function homeFor(role: Role): string {
  return role === 'data_engineer' ? '/upload' : '/home'
}

export function routesFor(role: Role): string[] {
  return role === 'data_engineer'
    ? ['/upload', '/mapping', '/monitoring', '/access-requests', '/disease-risk', '/research-workflow', '/evidence', '/audit', '/profile', '/settings']
    : ['/home', '/received-scores', '/disease-risk', '/research-workflow', '/worklist', '/follow-ups', '/members', '/evidence', '/audit', '/profile', '/settings']
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<SessionUser | null>(readStoredUser)
  const [isLoading, setIsLoading] = useState<boolean>(() => !IS_MOCK_MODE)

  useEffect(() => {
    if (IS_MOCK_MODE) {
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)
    httpAuth
      .me()
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    const handleUnauthorized = () => {
      setUser(null)
      queryClient.clear()
    }
    window.addEventListener('risklens:unauthorized', handleUnauthorized)

    return () => {
      cancelled = true
      window.removeEventListener('risklens:unauthorized', handleUnauthorized)
    }
  }, [queryClient])

  const login = useCallback(
    (next: SessionUser, keepSignedIn: boolean) => {
      queryClient.clear()
      setUser(next)
      if (!IS_MOCK_MODE) return
      try {
        const raw = JSON.stringify(next)
        if (keepSignedIn) {
          window.localStorage.setItem(STORAGE_KEY, raw)
          window.sessionStorage.removeItem(STORAGE_KEY)
        } else {
          window.sessionStorage.setItem(STORAGE_KEY, raw)
          window.localStorage.removeItem(STORAGE_KEY)
        }
      } catch {
        // Storage unavailable (private mode) — session lives in memory only.
      }
    },
    [queryClient],
  )

  const signIn = useCallback(
    async ({ role, email, password, keepSignedIn }: { role: Role; email: string; password: string; keepSignedIn: boolean }) => {
      const authenticated = await httpAuth.login({ role, email, password, keepSignedIn })
      await httpAuth.csrf().catch(() => undefined)
      queryClient.clear()
      setUser(authenticated)
      return authenticated
    },
    [queryClient],
  )

  const signUp = useCallback(
    async (payload: RegisterPayload) => {
      const registered = await httpAuth.register(payload)
      queryClient.clear()
      return registered
    },
    [queryClient],
  )

  const logout = useCallback(async () => {
    setUser(null)
    queryClient.clear()
    if (!IS_MOCK_MODE) {
      await httpAuth.logout().catch(() => undefined)
      return
    }
    try {
      window.localStorage.removeItem(STORAGE_KEY)
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }, [queryClient])

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      isLoading,
      login,
      signIn,
      signUp,
      logout,
      homePath: user ? homeFor(user.role) : '/login',
    }),
    [user, isLoading, login, signIn, signUp, logout],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
