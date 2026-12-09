import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Role, SessionUser } from '@/types/domain'

const STORAGE_KEY = 'risklens.session'

interface SessionContextValue {
  user: SessionUser | null
  login: (user: SessionUser, keepSignedIn: boolean) => void
  logout: () => void
  homePath: string
}

const SessionContext = createContext<SessionContextValue | null>(null)

function readStoredUser(): SessionUser | null {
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
    ? ['/upload', '/mapping', '/evidence', '/audit']
    : ['/home', '/worklist', '/members', '/evidence', '/audit']
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(readStoredUser)

  const login = useCallback((next: SessionUser, keepSignedIn: boolean) => {
    setUser(next)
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
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    try {
      window.localStorage.removeItem(STORAGE_KEY)
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }, [])

  const value = useMemo<SessionContextValue>(
    () => ({ user, login, logout, homePath: user ? homeFor(user.role) : '/login' }),
    [user, login, logout],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
