import { useEffect, useState } from 'react'

import type { MyTeamPlayer } from '@/data/dummy'
import type { FantasyRosterEntry, NflPlayer, NflPlayerSummary } from '@/lib/api'
import {
  getActivePlayerDirectory,
  getFantasyRosterByTeam,
  getPlayerById,
  getTeamName,
} from '@/lib/api'
import { mapInjuryStatus } from '@/lib/playerStatus'

// ─── Entry → MyTeamPlayer ─────────────────────────────────────────────────────

function toPlayer(
  entry: FantasyRosterEntry,
  summary: NflPlayerSummary | null,
  directory: Map<string, NflPlayer>,
): MyTeamPlayer | null {
  // Defenses are rostered by `defId` and have no row in nfl_players, so the
  // abbreviation and logo carried on the entry are all there is to render from.
  if (!entry.playerId && entry.defId) {
    const abbr = entry.teamAbbr ?? ''
    return {
      id: entry.defId,
      rosterId: entry.rosterId,
      name: abbr ? `${abbr} Defense` : 'Team Defense',
      position: 'DEF',
      teamKey: abbr,
      teamName: abbr,
      projectedPoints: 0,
      lastWeekPoints: 0,
      status: 'active',
      headshotUrl: entry.logoUrl ?? '',
      isStarter: entry.isStarter,
      slot: 'BN',
    }
  }

  // A roster row whose player is missing from /players is dropped rather than
  // rendered as a nameless card.
  if (!summary) return null

  // The summary supplies the stats; the directory supplies team and headshot.
  const full = entry.playerId ? directory.get(entry.playerId) : undefined

  return {
    id: entry.playerId ?? String(entry.id),
    rosterId: entry.rosterId,
    name: summary.name,
    position: summary.position,
    teamKey: full?.teamKey ?? '',
    teamName: full?.teamKey ?? '',
    projectedPoints: Number(summary.projectedPoints ?? 0),
    lastWeekPoints: Number(summary.previousWeekPoints ?? 0),
    status: mapInjuryStatus(summary.injuryStatus),
    headshotUrl: full?.headshotUrl ?? '',
    isStarter: entry.isStarter,
    slot: 'BN',
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface TeamRoster {
  players: Array<MyTeamPlayer>
  loading: boolean
  /** Re-runs the fetch against the current team — call after a lineup save so the baseline reflects what was just written. */
  refetch: () => void
}

/**
 * One fantasy team's roster, assembled from three endpoints:
 * `/fantasy/rosters?rosterId=` for the rows, `/players/{id}` for each
 * player's stats, and the cached active-player directory for team key and
 * headshot.
 *
 * Both the My Team page and the home-page lineup widget need exactly this
 * for whichever team is currently selected, so it lives here instead of
 * being duplicated (and drifting) in each route. Players come back
 * unslotted (`slot: 'BN'`) — deciding who starts is the caller's job.
 *
 * `week` pins each player's `projectedPoints` to that week (pass the team's
 * league `currentWeek`) so the total agrees with a matchup projection computed
 * for the same week; omit for each player's latest available projection.
 */
export function useTeamRoster(teamId: string | null, week?: number | null): TeamRoster {
  const [players, setPlayers] = useState<Array<MyTeamPlayer>>([])
  const [loading, setLoading] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!teamId) {
      // Switching teams (or signing out) has to clear the previous team's
      // roster, not leave it on screen behind the new selection.
      setPlayers([])
      setLoading(false)
      return
    }

    // Keyed on `teamId`, so switching teams while already on the page
    // refetches rather than leaving the previous team's roster in place.
    let cancelled = false
    setLoading(true)

    const load = async () => {
      const entries = await getFantasyRosterByTeam(teamId)
      if (cancelled || entries.length === 0) {
        if (!cancelled) setPlayers([])
        return
      }

      const [summaries, directory] = await Promise.all([
        Promise.all(
          entries.map((e) =>
            e.playerId ? getPlayerById(e.playerId, week ?? undefined) : Promise.resolve(null),
          ),
        ),
        getActivePlayerDirectory(),
      ])
      // TS doesn't re-widen `cancelled` across repeated `await`s in the same
      // function, so it wrongly sees this as dead — but the cleanup below can
      // still flip it between awaits.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (cancelled) return

      const mapped = entries
        .map((entry, i) => toPlayer(entry, summaries[i], directory))
        .filter((p): p is MyTeamPlayer => p !== null)

      // One lookup per distinct team rather than one per player.
      const keys = [...new Set(mapped.map((p) => p.teamKey).filter(Boolean))]
      const named = new Map(
        await Promise.all(
          keys.map(async (key) => [key, await getTeamName(key)] as const),
        ),
      )
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- see comment above
      if (cancelled) return

      setPlayers(
        mapped.map((p) => ({ ...p, teamName: named.get(p.teamKey) ?? p.teamName })),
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
  }, [teamId, week, reloadToken])

  const refetch = () => setReloadToken((t) => t + 1)

  return { players, loading, refetch }
}
