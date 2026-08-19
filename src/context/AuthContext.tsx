import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { UserDto } from '@/lib/api'
import { clearSession, getStoredUser, getToken, setSession } from '@/lib/auth'

interface AuthContextValue {
  user: UserDto | null
  token: string | null
  isAuthenticated: boolean
  /** Persist a session and update React state (used by both password and OAuth login). */
  login: (token: string, user: UserDto) => void
  /** Clear the session everywhere. */
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getToken())
  const [user, setUser] = useState<UserDto | null>(() => getStoredUser())

  const login = useCallback((nextToken: string, nextUser: UserDto) => {
    setSession(nextToken, nextUser)
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isAuthenticated: !!token, login, logout }),
    [user, token, login, logout],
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
