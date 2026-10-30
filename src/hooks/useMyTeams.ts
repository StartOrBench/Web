import { useEffect, useState } from 'react'

import type { RosterConfig } from '@/lib/api'
import { getFantasyLeagueById, getFantasyTeamsByUser } from '@/lib/api'
import { parseRosterConfig } from '@/lib/lineupSlots'
import { useAuth } from '@/context/AuthContext'

export interface MyTeamSummary {
  teamId: string
  teamName: string
  leagueId: number
  leagueName: string
  totPoints: number
  wins: number
  losses: number
  /**
   * League is synced from a 3rd-party provider (Sleeper/ESPN). The daily
   * import pipeline overwrites these rosters wholesale, so a lineup saved
   * here would just be clobbered — callers should disable saving for a team
   * with this set.
   */
  isImported: boolean
  /** The league's starter slots and bench size; null for an import from before slot layouts were stored. */
  rosterConfig: RosterConfig | null
  /** The league's current week, so projections can be pinned to the same week as matchup totals. */
  currentWeek: number | null
}

export interface MyTeams {
  teams: Array<MyTeamSummary>
  loading: boolean
}

/**
 * The signed-in user's fantasy teams, joined with each one's league name and
 * import status. This is the canonical "which teams does this user have"
 * fetch — the team switcher, and anything that needs to tell teams apart,
 * should read from here rather than re-deriving the same
 * `getFantasyTeamsByUser` + `getFantasyLeagueById` join.
 */
export function useMyTeams(): MyTeams {
  const { user } = useAuth()
  const userId = user?.id
  const [teams, setTeams] = useState<Array<MyTeamSummary>>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!userId) {
      setTeams([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    const load = async () => {
      const fantasyTeams = await getFantasyTeamsByUser(userId)
      if (cancelled || fantasyTeams.length === 0) {
        if (!cancelled) setTeams([])
        return
      }

      const leagues = await Promise.all(
        fantasyTeams.map((team) => getFantasyLeagueById(team.leagueId)),
      )
      // TS doesn't re-widen `cancelled` across repeated `await`s in the same
      // function, so it wrongly sees this as dead — but the cleanup below can
      // still flip it between the two awaits above.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (cancelled) return

      setTeams(
        fantasyTeams.map((team, i) => {
          const league = leagues[i]
          return {
            teamId: team.userTeamId,
            teamName: team.teamName,
            leagueId: team.leagueId,
            leagueName: league?.leagueName ?? `League ${team.leagueId}`,
            totPoints: team.totPoints,
            wins: team.wins,
            losses: team.losses,
            // Native leagues are provider 'SOB'; anything else came from an import.
            isImported: league?.provider != null && league.provider !== 'SOB',
            rosterConfig: parseRosterConfig(league?.leagueRules),
            currentWeek: league?.currentWeek ?? null,
          }
        }),
      )
    }

    load()
      .catch(() => {
        // Every helper in api.ts already logs and falls back to an empty
        // result, so there is nothing left to report here.
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId])

  return { teams, loading }
}
