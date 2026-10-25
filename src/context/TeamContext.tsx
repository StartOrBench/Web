import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { MyTeamSummary } from '@/hooks/useMyTeams'
import { useMyTeams } from '@/hooks/useMyTeams'
import { getStoredTeamId, setStoredTeamId, subscribeToStoredTeamId } from '@/lib/currentTeam'

interface TeamContextValue {
  teams: Array<MyTeamSummary>
  loading: boolean
  currentTeam: MyTeamSummary | null
  currentTeamId: string | null
  setCurrentTeamId: (teamId: string) => void
}

const TeamContext = createContext<TeamContextValue | null>(null)

export function TeamProvider({ children }: { children: ReactNode }) {
  const { teams, loading } = useMyTeams()
  const [currentTeamId, setCurrentTeamIdState] = useState(() => getStoredTeamId())

  // Another tab (or a sign-out) may change the selection from outside React.
  useEffect(() => subscribeToStoredTeamId(setCurrentTeamIdState), [])

  // Once the team list is known, fall back to the first team whenever the
  // stored selection doesn't point at one of this user's teams — unset,
  // stale from a team that no longer exists, or left over from a previous
  // user on the same browser.
  useEffect(() => {
    if (loading) return
    if (teams.length === 0) return
    if (currentTeamId && teams.some((t) => t.teamId === currentTeamId)) return

    const fallbackId = teams[0].teamId
    setStoredTeamId(fallbackId)
    setCurrentTeamIdState(fallbackId)
  }, [teams, loading, currentTeamId])

  const setCurrentTeamId = (teamId: string) => {
    setStoredTeamId(teamId)
    setCurrentTeamIdState(teamId)
  }

  const currentTeam = useMemo(
    () => teams.find((t) => t.teamId === currentTeamId) ?? null,
    [teams, currentTeamId],
  )

  const value = useMemo<TeamContextValue>(
    () => ({
      teams,
      loading,
      currentTeam,
      // Don't claim a team is selected until it's actually one of this
      // user's — avoids a one-render flash of a stale id from another user.
      currentTeamId: currentTeam?.teamId ?? null,
      setCurrentTeamId,
    }),
    [teams, loading, currentTeam],
  )

  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>
}

export function useCurrentTeam(): TeamContextValue {
  const ctx = useContext(TeamContext)
  if (!ctx) {
    throw new Error('useCurrentTeam must be used within a TeamProvider')
  }
  return ctx
}
