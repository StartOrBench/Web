import { useEffect, useState } from 'react'

import type { LiveGame } from '@/lib/api'
import { getLiveGamesToday } from '@/lib/api'

// The pipeline that fills nfl_scoreboard only refreshes every ~30s on game
// days (see LIVE_TICKER_DESIGN.md) — polling faster than that just re-reads
// the same row.
const POLL_INTERVAL_MS = 20_000

export interface LiveGames {
  games: Array<LiveGame>
  loading: boolean
}

/**
 * Polls `GET /nfl/scoreboard/today` on an interval. Pass `enabled: false` to
 * skip fetching entirely (e.g. while logged out, where the request would just
 * come back 403) without having to call this hook conditionally.
 */
export function useLiveGames(enabled: boolean): LiveGames {
  const [games, setGames] = useState<Array<LiveGame>>([])
  const [loading, setLoading] = useState(enabled)

  useEffect(() => {
    if (!enabled) {
      setGames([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    const poll = async () => {
      const next = await getLiveGamesToday()
      if (!cancelled) {
        setGames(next)
        setLoading(false)
      }
    }

    poll()
    const interval = setInterval(poll, POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [enabled])

  return { games, loading }
}
