import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { UserDto } from '@/lib/api'
import { clearSession, getSession, setSession, subscribeToSession } from '@/lib/auth'

interface AuthContextValue {
  user: UserDto | null
  token: string | null
  isAuthenticated: boolean
  /** Persist a session and update React state. Called after a successful OAuth exchange. */
  login: (token: string, user: UserDto) => void
  /** Clear the session everywhere. */
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  // One state object rather than two, so token and user can never disagree
  // about whether a session exists.
  const [session, setSessionState] = useState(() => getSession())

  // The session can also change from outside React: `apiFetch` clears it on a
  // 401, an expired token is dropped on read, and another tab may sign in or
  // out. Without this the header would keep showing a signed-in user after the
  // token backing it is already gone.
  useEffect(() => subscribeToSession(setSessionState), [])

  const login = useCallback((nextToken: string, nextUser: UserDto) => {
    setSession(nextToken, nextUser)
    setSessionState({ token: nextToken, user: nextUser })
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setSessionState(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: !!session,
      login,
      logout,
    }),
    [session, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
