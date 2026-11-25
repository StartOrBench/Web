import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { ArrowLeftRight, History, ListOrdered, Loader2 } from 'lucide-react'

import type { DraftPick, FantasyLeague, Trade, TradeItem } from '@/lib/api'
import type { TransactionType } from '@/lib/leagueHistory'
import { useLeagueHistory } from '@/hooks/useLeagueHistory'
import LeaguePageShell from '@/components/LeaguePageShell'
import PositionBadge from '@/components/ui/PositionBadge'

export const Route = createFileRoute('/leagues/$leagueId/history')({
  component: LeagueHistoryPage,
})

function LeagueHistoryPage() {
  const { leagueId } = Route.useParams()

  return (
    <LeaguePageShell leagueId={Number(leagueId)} active="history">
      {(league) => <LeagueHistoryView league={league} />}
    </LeaguePageShell>
  )
}

// ─── Filters ────────────────────────────────────────────────────────────────

type FilterType = 'ALL' | TransactionType

const FILTERS: Array<{ key: FilterType; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'TRADE', label: 'Trades' },
  { key: 'DRAFT', label: 'Draft' },
  { key: 'ADD', label: 'Adds' },
  { key: 'DROP', label: 'Drops' },
]

// ─── Page ─────────────────────────────────────────────────────────────────────

function LeagueHistoryView({ league }: { league: FantasyLeague }) {
  // Native leagues have provider 'SOB'; anything else came from an import and
  // has no trades/draft on this side — same rule TeamContext uses for isImported.
  const isImported = league.provider != null && league.provider !== 'SOB'
  const { transactions, loading } = useLeagueHistory(
    isImported ? null : league.leagueId,
  )
  const [filter, setFilter] = useState<FilterType>('ALL')

  if (isImported) {
    return (
      <EmptyState
        icon={History}
        title="History isn't tracked here"
        message={`${league.leagueName} is synced from an import, so trades, drafts, and roster moves happen on its original provider instead.`}
      />
    )
  }

  const counts: Record<FilterType, number> = {
    ALL: transactions.length,
    TRADE: transactions.filter((t) => t.type === 'TRADE').length,
    DRAFT: transactions.filter((t) => t.type === 'DRAFT').length,
    ADD: 0,
    DROP: 0,
  }
  const filtered =
    filter === 'ALL'
      ? transactions
      : transactions.filter((t) => t.type === filter)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === f.key
                ? 'bg-green-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'
            }`}
          >
            {f.label}
            <span
              className={filter === f.key ? 'text-green-100' : 'text-gray-600'}
            >
              {counts[f.key]}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-24 text-gray-400">
          <Loader2 size={24} className="animate-spin" />
          <span className="text-sm">Loading history…</span>
        </div>
      ) : filter === 'ADD' || filter === 'DROP' ? (
        <EmptyState
          icon={History}
          title={
            filter === 'ADD'
              ? "Adds aren't tracked yet"
              : "Drops aren't tracked yet"
          }
          message="Free agency isn't available in this league yet — once it is, pickups and drops will show up here."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No transactions yet"
          message="Trades and draft picks will show up here as they happen."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((tx) =>
            tx.type === 'TRADE' ? (
              <TradeHistoryCard key={tx.id} trade={tx.trade} />
            ) : (
              <DraftHistoryCard key={tx.id} pick={tx.pick} />
            ),
          )}
        </div>
      )}
    </div>
  )
}

// ─── Trade card ───────────────────────────────────────────────────────────────

function TradeHistoryCard({ trade }: { trade: Trade }) {
  const proposerGave = trade.items.filter(
    (i) => i.fromTeamId === trade.proposerTeamId,
  )
  const recipientGave = trade.items.filter(
    (i) => i.fromTeamId === trade.recipientTeamId,
  )
  const date = new Date(trade.respondedAt ?? trade.createdAt)

  return (
    <div className="rounded-xl border border-gray-700 bg-gray-800/60 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-blue-400/10 p-1.5 text-blue-400">
            <ArrowLeftRight size={14} />
          </div>
          <p className="text-sm font-semibold text-white">
            {trade.proposerTeamName} ↔ {trade.recipientTeamName}
          </p>
        </div>
        <p className="flex-shrink-0 text-xs text-gray-500">
          {date.toLocaleDateString()} at{' '}
          {date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <TradeSideList teamName={trade.proposerTeamName} items={proposerGave} />
        <TradeSideList
          teamName={trade.recipientTeamName}
          items={recipientGave}
        />
      </div>
    </div>
  )
}

function TradeSideList({
  teamName,
  items,
}: {
  teamName: string
  items: Array<TradeItem>
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {teamName} sent
      </p>
      {items.length === 0 ? (
        <p className="text-sm text-gray-600">—</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {items.map((item) => (
            <li
              key={item.playerId ?? item.defId}
              className="flex items-center gap-1.5 text-sm text-white"
            >
              <PositionBadge position={item.position} />
              {item.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ─── Draft card ───────────────────────────────────────────────────────────────

function DraftHistoryCard({ pick }: { pick: DraftPick }) {
  const date = pick.pickedAt ? new Date(pick.pickedAt) : null

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-700 bg-gray-800/60 p-4">
      <div className="flex-shrink-0 rounded-md bg-purple-400/10 p-1.5 text-purple-400">
        <ListOrdered size={14} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">
          {pick.teamName} drafted {pick.name}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5">
          {pick.position && <PositionBadge position={pick.position} />}
          <span className="text-xs text-gray-500">
            Round {pick.round}, Pick {pick.pickNo}
          </span>
        </div>
      </div>
      {date && (
        <p className="flex-shrink-0 text-xs text-gray-500">
          {date.toLocaleDateString()}
        </p>
      )}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({
  icon: Icon,
  title,
  message,
}: {
  icon: typeof History
  title: string
  message: string
}) {
  return (
    <div className="rounded-xl border border-gray-700 bg-gray-800/60 p-8 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-800">
        <Icon size={28} className="text-gray-600" />
      </div>
      <h2 className="mb-2 text-lg font-bold text-white">{title}</h2>
      <p className="mx-auto max-w-sm text-sm text-gray-400">{message}</p>
    </div>
  )
}
