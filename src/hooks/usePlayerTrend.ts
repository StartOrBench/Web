import { useEffect, useMemo, useState } from 'react'

import type { NflWeeklyPoints } from '@/lib/api'
import { getPlayerTrend } from '@/lib/api'

// ─── Trend shape ──────────────────────────────────────────────────────────────

export interface TrendWeek {
  week: number
  /**
   * Null when the player has a row for the week but no scoring line behind it —
   * an inactive week. Kept in the series so the chart can draw the gap instead
   * of closing it up and implying the weeks were consecutive.
   */
  points: number | null
  opponent: string | null
}

/** How many of the most recent scored weeks "recently" means. */
export const RECENT_WEEKS = 3

/** Below this many points, a move up or down is noise rather than a trend. */
const FLAT_THRESHOLD = 1

export interface PlayerTrend {
  /** The season the weeks belong to; null for an empty series. */
  season: number | null
  /** Which scoring column the points came from — see `pickScoring`. */
  scoring: 'PPR' | 'Std'
  /** Every week the API returned, oldest first, scoreless weeks included. */
  weeks: Array<TrendWeek>
  /** Just the weeks that have a score, oldest first. */
  scored: Array<TrendWeek>
  /** Mean of every scored week. */
  average: number | null
  /** The most recent scored week's points. */
  last: number | null
  /** Mean of the last `RECENT_WEEKS` scored weeks. */
  recentAverage: number | null
  /**
   * `recentAverage - average`. Positive means the player is scoring above their
   * own season pace — the question a manager is actually asking. Null until
   * there are at least two scored weeks, since one week has no pace to beat.
   */
  delta: number | null
  direction: 'up' | 'down' | 'flat'
}

export const EMPTY_TREND: PlayerTrend = {
  season: null,
  scoring: 'PPR',
  weeks: [],
  scored: [],
  average: null,
  last: null,
  recentAverage: null,
  delta: null,
  direction: 'flat',
}

// ─── Derivation ───────────────────────────────────────────────────────────────

function mean(values: Array<number>): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

/**
 * PPR when the whole series has it, standard otherwise.
 *
 * Mixing the two columns within one line would make the shape meaningless — a
 * week could rise purely because it was the one with a PPR value — so the choice
 * is made once for the series and reported on the label.
 */
function pickScoring(rows: Array<NflWeeklyPoints>): 'PPR' | 'Std' {
  const scoredRows = rows.filter((r) => r.fantasyPoints != null || r.fantasyPointsPpr != null)
  if (scoredRows.length === 0) return 'PPR'
  return scoredRows.every((r) => r.fantasyPointsPpr != null) ? 'PPR' : 'Std'
}

/** Everything the sparkline and the weekly chart read, derived from the raw weeks. */
export function buildTrend(rows: Array<NflWeeklyPoints>): PlayerTrend {
  if (rows.length === 0) return EMPTY_TREND

  const scoring = pickScoring(rows)
  const weeks: Array<TrendWeek> = rows.map((row) => ({
    week: row.week,
    points: scoring === 'PPR' ? row.fantasyPointsPpr : row.fantasyPoints,
    opponent: row.opponentTeam,
  }))

  const scored = weeks.filter((w) => w.points != null)
  const values = scored.map((w) => w.points as number)
  const average = mean(values)
  const recentAverage = mean(values.slice(-RECENT_WEEKS))
  const delta =
    values.length >= 2 && average != null && recentAverage != null
      ? recentAverage - average
      : null

  return {
    season: rows[0].season,
    scoring,
    weeks,
    scored,
    average,
    last: values.length > 0 ? values[values.length - 1] : null,
    recentAverage,
    delta,
    direction:
      delta == null || Math.abs(delta) < FLAT_THRESHOLD ? 'flat' : delta > 0 ? 'up' : 'down',
  }
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

export interface PlayerTrendState {
  trend: PlayerTrend | null
  loading: boolean
}

/**
 * One player's weekly fantasy-points trend.
 *
 * Pass `null` to hold the hook idle — the players table only wants a row's series
 * once the row is on screen, and the card only once it's open, so neither should
 * fetch before then. Requests are shared through the cache in `api.ts`, so a row
 * and the card it opens cost one round trip between them.
 */
export function usePlayerTrend(playerId: string | null): PlayerTrendState {
  const [trend, setTrend] = useState<PlayerTrend | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!playerId) {
      setTrend(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    getPlayerTrend(playerId)
      .then((rows) => {
        if (!cancelled) setTrend(buildTrend(rows))
      })
      .catch(() => {
        // `getPlayerPointsTrend` already logs and falls back to an empty series.
        if (!cancelled) setTrend(EMPTY_TREND)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [playerId])

  return { trend, loading }
}

export interface PlayerTrendsState {
  trends: Map<string, PlayerTrend>
  loading: boolean
}

/**
 * Trends for a whole roster in one pass, keyed by player id.
 *
 * A roster's rows all want a sparkline at once, and one hook per row would mean a
 * dozen independent loading states flickering in sequence. Ids are joined into
 * the effect's dep, so a re-render with the same roster doesn't refetch.
 */
export function usePlayerTrends(playerIds: Array<string>): PlayerTrendsState {
  const [trends, setTrends] = useState<Map<string, PlayerTrend>>(new Map())
  const [loading, setLoading] = useState(false)

  const key = playerIds.join(',')
  // Rebuilt from `key` so the effect below doesn't depend on a fresh array
  // identity every render.
  const ids = useMemo(() => (key ? key.split(',') : []), [key])

  useEffect(() => {
    if (ids.length === 0) {
      setTrends(new Map())
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    Promise.all(
      ids.map(async (id) => [id, buildTrend(await getPlayerTrend(id))] as const),
    )
      .then((entries) => {
        if (!cancelled) setTrends(new Map(entries))
      })
      .catch(() => {
        if (!cancelled) setTrends(new Map())
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [ids])

  return { trends, loading }
}
