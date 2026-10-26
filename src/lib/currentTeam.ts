// Persists which of the signed-in user's fantasy teams is currently selected
// in the team switcher. Follows the same pattern as `auth.ts`: a small
// read/write surface, try/catch around every localStorage access, and a
// `storage`-event subscription so every tab agrees on the current pick.

const TEAM_ID_KEY = 'sob.currentTeamId'

export function getStoredTeamId(): string | null {
  try {
    return localStorage.getItem(TEAM_ID_KEY)
  } catch {
    return null
  }
}

export function setStoredTeamId(teamId: string): void {
  try {
    localStorage.setItem(TEAM_ID_KEY, teamId)
  } catch {
    // Storage may be unavailable (private mode / quota) — fail silently.
  }
  notify(teamId)
}

type TeamIdListener = (teamId: string | null) => void

const listeners = new Set<TeamIdListener>()

function notify(teamId: string | null): void {
  for (const listener of listeners) listener(teamId)
}

export function subscribeToStoredTeamId(listener: TeamIdListener): () => void {
  listeners.add(listener)

  const onStorage = (e: StorageEvent) => {
    if (e.key === TEAM_ID_KEY || e.key === null) {
      listener(getStoredTeamId())
    }
  }
  window.addEventListener('storage', onStorage)

  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}
