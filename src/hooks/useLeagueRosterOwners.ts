import { useEffect, useState } from 'react'

import type { FantasyTeamInfo } from '@/lib/api'
import { getLeagueRosteredAssets } from '@/lib/api'
import { useLeagueTeams } from '@/hooks/useLeagueTeams'

export interface LeagueRosterOwners {
  /** The team that rosters this player/defense id, or null if it's unrostered or couldn't be loaded. */
  ownerOf: (id: string) => FantasyTeamInfo | null
  loading: boolean
}

/**
 * Who in a league owns each rostered player and defense — joins the league's rosters
 * (`getLeagueRosteredAssets`) with its teams (`useLeagueTeams`) so a caller can go straight
 * from a player id to the team (and owner) that has them. Used by the Players page and the
 * trade composer, which both need the same "who owns this" lookup.
 */
export function useLeagueRosterOwners(
  leagueId: number | null,
): LeagueRosterOwners {
  const { teams, loading: teamsLoading } = useLeagueTeams(leagueId)
  // assetId -> rosterId (the owning team's id); null until loaded, or if it couldn't be.
  const [byId, setById] = useState<Map<string, string> | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (leagueId == null) {
      setById(null)
      return
    }
    let cancelled = false
    setLoading(true)
    getLeagueRosteredAssets(leagueId).then((assets) => {
      if (cancelled) return
      if (!assets) {
        setById(null)
      } else {
        const map = new Map<string, string>()
        for (const asset of assets) {
          const id = asset.playerId ?? asset.defId
          if (id) map.set(id, asset.rosterId)
        }
        setById(map)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [leagueId])

  const teamsById = new Map(teams.map((t) => [t.userTeamId, t]))
  const ownerOf = (id: string) => {
    const rosterId = byId?.get(id)
    return rosterId ? (teamsById.get(rosterId) ?? null) : null
  }

  return { ownerOf, loading: loading || teamsLoading }
}
