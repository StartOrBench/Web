import { useEffect, useState } from 'react'

import type { FantasyTeamInfo } from '@/lib/api'
import { getFantasyTeamsByLeague } from '@/lib/api'

export interface LeagueTeams {
  teams: Array<FantasyTeamInfo>
  loading: boolean
}

/** Every team in a league, in standings order (the API sorts by record, then points). */
export function useLeagueTeams(leagueId: number | null): LeagueTeams {
  const [teams, setTeams] = useState<Array<FantasyTeamInfo>>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (leagueId == null) {
      setTeams([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    getFantasyTeamsByLeague(leagueId).then((result) => {
      if (cancelled) return
      setTeams(result)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [leagueId])

  return { teams, loading }
}
