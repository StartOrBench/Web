// Persists unsaved My Team lineup edits (drag-and-drop, Optimize Lineup) to
// localStorage, scoped per user *and* per team, so a refresh doesn't silently
// discard work that hasn't been committed with Save Lineup. Scoping by team
// (not just user) matters once a user can switch between teams: the same
// real-world player can be rostered on two different teams, and keying only
// by user would let a slot assignment from one team bleed into the other.
// Follows the same pattern as `auth.ts`: a small read/write/clear surface,
// try/catch around every localStorage access (private mode / quota can
// throw).

export interface LineupDraftEntry {
  slot: string
  isStarter: boolean
}

/** Keyed by player/def id — exactly the `slot`/`isStarter` fields `MyTeamPlayer` carries. */
export type LineupDraft = Record<string, LineupDraftEntry | undefined>

function draftKey(userId: string, teamId: string): string {
  return `sob.lineupDraft.${userId}.${teamId}`
}

export function readLineupDraft(userId: string, teamId: string): LineupDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(userId, teamId))
    return raw ? (JSON.parse(raw) as LineupDraft) : null
  } catch {
    return null
  }
}

export function writeLineupDraft(userId: string, teamId: string, draft: LineupDraft): void {
  try {
    localStorage.setItem(draftKey(userId, teamId), JSON.stringify(draft))
  } catch {
    // Storage may be unavailable (private mode / quota) — fail silently; the
    // edit still works, it just won't survive a refresh.
  }
}

export function clearLineupDraft(userId: string, teamId: string): void {
  try {
    localStorage.removeItem(draftKey(userId, teamId))
  } catch {
    // ignore
  }
}
