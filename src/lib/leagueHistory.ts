import type { DraftPick, Trade } from './api'

// League history merges every roster-affecting event the API can account for
// into one feed. Trades and completed draft picks have real backing data;
// ADD/DROP exist as types so the history page's filter UI is ready for free
// agency, but nothing produces them yet — see src/routes/leagues.$leagueId.history.tsx.

export type TransactionType = 'TRADE' | 'DRAFT' | 'ADD' | 'DROP'

export interface TradeTransaction {
  id: string
  type: 'TRADE'
  timestamp: string
  trade: Trade
}

export interface DraftTransaction {
  id: string
  type: 'DRAFT'
  timestamp: string
  pick: DraftPick
}

export type LeagueTransaction = TradeTransaction | DraftTransaction

/** Accepted trades as history entries — the only trade status that actually moved players. */
export function tradesToTransactions(
  trades: Array<Trade>,
): Array<TradeTransaction> {
  return trades
    .filter((trade) => trade.status === 'ACCEPTED')
    .map((trade) => ({
      id: `trade-${trade.tradeId}`,
      type: 'TRADE' as const,
      timestamp: trade.respondedAt ?? trade.createdAt,
      trade,
    }))
}

/** Made picks (playerId or defId set) as history entries; the pick on the clock and empty slots are skipped. */
export function draftPicksToTransactions(
  picks: Array<DraftPick>,
): Array<DraftTransaction> {
  return picks
    .filter((pick) => pick.playerId != null || pick.defId != null)
    .map((pick) => ({
      id: `draft-${pick.pickNo}`,
      type: 'DRAFT' as const,
      timestamp: pick.pickedAt ?? '',
      pick,
    }))
}

/** Combines transaction lists into one feed, newest first. */
export function mergeTransactions(
  ...lists: Array<Array<LeagueTransaction>>
): Array<LeagueTransaction> {
  return lists
    .flat()
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )
}

/** One flattened, display-ready line — a trade with N items becomes N rows, one per player/defense moved. */
export interface TransactionRow {
  id: string
  type: TransactionType
  timestamp: string
  title: string
  subtitle: string
  position: string
}

export function transactionsToRows(
  transactions: Array<LeagueTransaction>,
): Array<TransactionRow> {
  return transactions.flatMap((tx): Array<TransactionRow> => {
    if (tx.type === 'TRADE') {
      return tx.trade.items.map((item) => ({
        id: `${tx.id}-${item.playerId ?? item.defId}`,
        type: 'TRADE',
        timestamp: tx.timestamp,
        title: `Traded · ${item.name}`,
        subtitle: `to ${item.fromTeamId === tx.trade.proposerTeamId ? tx.trade.recipientTeamName : tx.trade.proposerTeamName}`,
        position: item.position,
      }))
    }
    return [
      {
        id: tx.id,
        type: 'DRAFT',
        timestamp: tx.timestamp,
        title: `Drafted · ${tx.pick.name}`,
        subtitle: `${tx.pick.teamName} · Round ${tx.pick.round}, Pick ${tx.pick.pickNo}`,
        position: tx.pick.position ?? '',
      },
    ]
  })
}
