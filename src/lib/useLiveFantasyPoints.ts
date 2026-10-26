import { useEffect, useState } from 'react'

import { getLiveDefensePoints, getLivePlayerPoints } from '@/lib/api'

// Matches useLiveGames' cadence — no point polling points faster than the
// pipeline that writes them refreshes.
const POLL_INTERVAL_MS = 20_000

export interface LiveFantasyPoints {
  /** playerId -> live fantasy_points_ppr for the week. */
  playerPoints: Map<string, number>
  /** teamAbbr -> live fantasy_points_ppr for the week (only refreshes at game-end — see LIVE_TICKER_DESIGN.md). */
  defensePoints: Map<string, number>
}

const EMPTY: LiveFantasyPoints = { playerPoints: new Map(), defensePoints: new Map() }

/**
 * Polls live fantasy point totals for one season/week. Pass `null` for
 * either (e.g. before `useLiveGames` has returned a game to read the
 * season/week off of) to skip fetching.
 */
export function useLiveFantasyPoints(season: number | null, week: number | null): LiveFantasyPoints {
  const [points, setPoints] = useState<LiveFantasyPoints>(EMPTY)

  useEffect(() => {
    if (season == null || week == null) {
      setPoints(EMPTY)
      return
    }

    let cancelled = false

    const poll = async () => {
      const [players, defenses] = await Promise.all([
        getLivePlayerPoints(season, week),
        getLiveDefensePoints(season, week),
      ])
      if (cancelled) return
      setPoints({
        playerPoints: new Map(players.map((p) => [p.playerId, p.fantasyPointsPpr ?? 0])),
        defensePoints: new Map(defenses.map((d) => [d.teamAbbr, d.fantasyPointsPpr ?? 0])),
      })
    }

    poll()
    const interval = setInterval(poll, POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [season, week])

  return points
}
