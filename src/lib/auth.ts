import type { UserDto } from '@/lib/api'

// Single source of truth for how the auth session is persisted in the browser.
// Every part of the app should read/write the session through these helpers
// rather than touching localStorage directly.

const TOKEN_KEY = 'sob.token'
const USER_KEY = 'sob.user'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function getStoredUser(): UserDto | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as UserDto) : null
  } catch {
    return null
  }
}

export function setSession(token: string, user: UserDto): void {
  try {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  } catch {
    // Storage may be unavailable (private mode / quota) — fail silently.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  } catch {
    // ignore
  }
}
