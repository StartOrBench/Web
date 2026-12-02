import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { UserDto } from '@/lib/api'
import { clearSession, getSession, getToken, setSession, subscribeToSession } from '@/lib/auth'

interface AuthContextValue {
  user: UserDto | null
  token: string | null
  isAuthenticated: boolean
  /** Persist a session and update React state. Called after a successful OAuth exchange. */
  login: (token: string, user: UserDto) => void
  /** Replace the stored profile, keeping the current token. For self-edits. */
  updateUser: (user: UserDto) => void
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

  // A token that expires while this tab just sits open is otherwise only
  // noticed the next time something calls getToken() — e.g. the next apiFetch
  // — so a user can look signed in for the whole idle stretch and then hit a
  // confusing failure on the action that finally makes that call. Re-checking
  // on a timer and on tab refocus calls getSession() purely for its side
  // effect of clearing (and notifying) an expired session, so isAuthenticated
  // flips before the user acts rather than mid-action.
  useEffect(() => {
    const recheck = () => getSession()
    const interval = setInterval(recheck, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') recheck()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const login = useCallback((nextToken: string, nextUser: UserDto) => {
    setSession(nextToken, nextUser)
    setSessionState({ token: nextToken, user: nextUser })
  }, [])

  // Profile edits hand back a fresh UserDto but no new JWT, so the token is
  // read back rather than threaded through — that also means a call that races
  // a logout can't resurrect a session that's already gone.
  const updateUser = useCallback((nextUser: UserDto) => {
    const currentToken = getToken()
    if (!currentToken) return
    setSession(currentToken, nextUser)
    setSessionState({ token: currentToken, user: nextUser })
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
      updateUser,
      logout,
    }),
    [session, login, updateUser, logout],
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
