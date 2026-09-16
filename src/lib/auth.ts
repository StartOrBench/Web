import type { UserDto } from '@/lib/api'

// Single source of truth for how the auth session is persisted in the browser.
// Every part of the app should read/write the session through these helpers
// rather than touching localStorage directly.

const TOKEN_KEY = 'sob.token'
const USER_KEY = 'sob.user'

export interface Session {
  token: string
  user: UserDto
}

/**
 * Reads the `exp` claim out of a JWT without verifying the signature — the
 * server is the only party that can actually validate the token, but reading
 * the expiry lets the UI drop a dead session instead of rendering a logged-in
 * shell whose every request will come back 401.
 *
 * Returns `true` for anything it can't parse, so a malformed token is treated
 * as unusable rather than as valid forever.
 */
export function isTokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1]
    if (!payload) return true
    // JWTs are base64url; atob wants standard base64 with padding.
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const { exp } = JSON.parse(atob(padded)) as { exp?: number }
    if (typeof exp !== 'number') return true
    return exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function readUser(): UserDto | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as UserDto) : null
  } catch {
    return null
  }
}

/**
 * The current session, or `null` if there isn't a usable one. A stored token
 * that has already expired is cleared as a side effect so the next read is
 * consistent with what the server would accept.
 */
export function getSession(): Session | null {
  const token = readToken()
  const user = readUser()
  if (!token || !user) return null
  if (isTokenExpired(token)) {
    clearSession()
    return null
  }
  return { token, user }
}

export function getToken(): string | null {
  return getSession()?.token ?? null
}

export function getStoredUser(): UserDto | null {
  return getSession()?.user ?? null
}

export function setSession(token: string, user: UserDto): void {
  try {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  } catch {
    // Storage may be unavailable (private mode / quota) — fail silently.
  }
  notify()
}

export function clearSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  } catch {
    // ignore
  }
  notify()
}

// ─── Change notification ──────────────────────────────────────────────────────
// `apiFetch` clears the session from outside React when a request comes back
// 401. Without a signal, React state would keep claiming the user is signed in
// while localStorage is already empty. Subscribers are also notified when
// another tab signs in or out, so all tabs agree on who is logged in.

type SessionListener = (session: Session | null) => void

const listeners = new Set<SessionListener>()

function notify(): void {
  // Read directly rather than via getSession(), which clears expired tokens and
  // would re-enter notify().
  const token = readToken()
  const user = readUser()
  const session = token && user && !isTokenExpired(token) ? { token, user } : null
  for (const listener of listeners) listener(session)
}

export function subscribeToSession(listener: SessionListener): () => void {
  listeners.add(listener)

  const onStorage = (e: StorageEvent) => {
    if (e.key === TOKEN_KEY || e.key === USER_KEY || e.key === null) {
      listener(getSession())
    }
  }
  window.addEventListener('storage', onStorage)

  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

// ─── First-run profile setup ──────────────────────────────────────────────────
// Signing in with Google creates the account for you, so a brand-new user has a
// row in the database before they've chosen anything. The backend fills the
// required `username` column with a placeholder (`google_<subject>` — see
// `UserRepository.findOrCreateGoogleUser`), which doubles as the flag for
// "this person has never set up their profile".

const SETUP_PLACEHOLDER_PREFIX = 'google_'
const SETUP_DISMISSED_KEY = 'sob.setupDismissed'

/** True when `user` is still carrying a generated username instead of a chosen one. */
export function needsProfileSetup(user: UserDto | null): boolean {
  if (!user) return false
  const username = user.username.trim()
  return username === '' || username.startsWith(SETUP_PLACEHOLDER_PREFIX)
}

/**
 * What to call `user` in the UI. The placeholder username is a database
 * artifact — a raw Google subject id — so showing it is worse than showing
 * nothing. Anyone who skipped setup (or is mid-signup) gets their email
 * instead, which is at least something they recognise as theirs.
 */
export function displayName(user: UserDto | null): string {
  if (!user) return ''
  if (!needsProfileSetup(user)) return user.username.trim()

  const email = user.email.trim()
  if (email) return email

  // Both missing is not a state the API should produce, but the header still
  // has to render something rather than an empty gap next to the avatar.
  const fullName = `${user.firstName} ${user.lastName}`.trim()
  return fullName || 'Account'
}

/**
 * Lets someone leave the setup page without choosing a username. Stored in
 * `sessionStorage`, not `localStorage`, so the prompt comes back next visit —
 * skipping is meant to unblock the current session, not to opt out for good.
 */
export function dismissProfileSetup(): void {
  try {
    sessionStorage.setItem(SETUP_DISMISSED_KEY, '1')
  } catch {
    // ignore — worst case the user is asked again on the next navigation
  }
}

export function isProfileSetupDismissed(): boolean {
  try {
    return sessionStorage.getItem(SETUP_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}
