import { useEffect, useState } from 'react'

import { getFantasyLeagueById, getFantasyTeamsByUser } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'

export interface ImportedTeams {
  /**
   * Fantasy team ids (`fantasy_rosters.roster_id`) whose league is synced from
   * a 3rd-party provider (Sleeper/ESPN). The daily import pipeline overwrites
   * these rosters wholesale, so a lineup saved here would just be clobbered —
   * callers should disable saving for any team id in this set.
   */
  importedTeamIds: Set<string>
  loading: boolean
}

/**
 * Looks up which of the signed-in user's fantasy teams belong to an imported
 * league, by fetching each team's league and checking `provider` (non-null =
 * imported). Separate from `useMyRoster` because only the lineup-save flow
 * needs it — the roster view itself doesn't care where a team came from.
 */
export function useImportedTeams(): ImportedTeams {
  const { user } = useAuth()
  const userId = user?.id
  const [importedTeamIds, setImportedTeamIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!userId) {
      setImportedTeamIds(new Set())
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    const load = async () => {
      const teams = await getFantasyTeamsByUser(userId)
      if (cancelled || teams.length === 0) {
        if (!cancelled) setImportedTeamIds(new Set())
        return
      }

      const leagues = await Promise.all(teams.map((team) => getFantasyLeagueById(team.leagueId)))
      // TS doesn't re-widen `cancelled` across repeated `await`s in the same
      // function, so it wrongly sees this as dead — but the cleanup below can
      // still flip it between the two awaits above.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (cancelled) return

      const locked = teams
        .filter((_, i) => leagues[i]?.provider != null)
        .map((team) => team.userTeamId)
      setImportedTeamIds(new Set(locked))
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

  return { importedTeamIds, loading }
}
