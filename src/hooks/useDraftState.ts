import { useEffect, useRef, useState } from 'react'

import type { DraftState } from '@/lib/api'
import { getDraftState } from '@/lib/api'

// A snake/linear draft has no push channel — see LIVE_TICKER_DESIGN.md for why
// this codebase polls rather than reaching for SSE/WebSocket. Picks are rare
// enough events that a 3s interval feels responsive without hammering the API.
const POLL_INTERVAL_MS = 3_000

export interface DraftStatePoll {
  /** Null while loading, if the league has no draft yet, or on a load error. */
  state: DraftState | null
  loading: boolean
  /** Re-fetch right away — call after this client makes a pick so its own UI doesn't wait for the next tick. */
  refresh: () => void
}

/**
 * Polls `GET /fantasy/leagues/{leagueId}/draft` on an interval while the draft
 * is in progress, and stops once it's COMPLETED (nothing about it changes after
 * that). Pass null to skip fetching, e.g. before the league id is known.
 */
export function useDraftState(leagueId: number | null): DraftStatePoll {
  const [state, setState] = useState<DraftState | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshToken, setRefreshToken] = useState(0)
  const statusRef = useRef<DraftState['draft']['status'] | null>(null)

  useEffect(() => {
    if (leagueId == null) {
      setState(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    const poll = async () => {
      const next = await getDraftState(leagueId)
      if (cancelled) return
      setState(next)
      statusRef.current = next?.draft.status ?? null
      setLoading(false)
    }

    poll()
    const interval = setInterval(() => {
      if (statusRef.current === 'COMPLETED') return
      poll()
    }, POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [leagueId, refreshToken])

  return { state, loading, refresh: () => setRefreshToken((n) => n + 1) }
}
