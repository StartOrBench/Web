import { useEffect, useState } from 'react'

import type { LeagueTransaction } from '@/lib/leagueHistory'
import { getDraftState, getLeagueTrades } from '@/lib/api'
import {
  draftPicksToTransactions,
  mergeTransactions,
  tradesToTransactions,
} from '@/lib/leagueHistory'

export interface LeagueHistory {
  transactions: Array<LeagueTransaction>
  loading: boolean
}

/**
 * Every trade- and draft-sourced transaction in a league, newest first. Pass
 * null to skip fetching, e.g. before the league id is known. Shared by the
 * dashboard's recent-moves widget and the full league history page so both
 * read the same feed.
 */
export function useLeagueHistory(leagueId: number | null): LeagueHistory {
  const [transactions, setTransactions] = useState<Array<LeagueTransaction>>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (leagueId == null) {
      setTransactions([])
      return
    }
    let cancelled = false
    setLoading(true)
    Promise.all([
      // 100 is the backend's hard cap (TradeRepository#findByLeague) — asking
      // for more throws, which surfaces as a request failure here.
      getLeagueTrades(leagueId, 'ACCEPTED', 100),
      getDraftState(leagueId),
    ]).then(([trades, draftState]) => {
      if (cancelled) return
      setTransactions(
        mergeTransactions(
          tradesToTransactions(trades),
          draftPicksToTransactions(draftState?.picks ?? []),
        ),
      )
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [leagueId])

  return { transactions, loading }
}
