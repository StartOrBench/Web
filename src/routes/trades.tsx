import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  Check,
  Clock,
  Loader2,
  Plus,
  Users,
  X,
} from 'lucide-react'

import type { Trade } from '@/lib/api'
import {
  acceptTrade,
  cancelTrade,
  declineTrade,
  getLeagueTrades,
} from '@/lib/api'
import TeamSwitcher from '@/components/TeamSwitcher'
import TradeComposerModal from '@/components/TradeComposerModal'
import { useCurrentTeam } from '@/context/TeamContext'

interface TradesSearch {
  /** A playerId to pre-check into "receive" — set when arriving from a player card. */
  proposeFor: string | null
  /** The team to trade with — set alongside proposeFor. */
  recipientTeamId: string | null
}

export const Route = createFileRoute('/trades')({
  component: TradesPage,
  validateSearch: (search: Record<string, unknown>): TradesSearch => ({
    proposeFor:
      typeof search.proposeFor === 'string' ? search.proposeFor : null,
    recipientTeamId:
      typeof search.recipientTeamId === 'string'
        ? search.recipientTeamId
        : null,
  }),
})

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-yellow-500/20 text-yellow-400',
  ACCEPTED: 'bg-green-500/20 text-green-400',
  DECLINED: 'bg-red-500/20 text-red-400',
  CANCELLED: 'bg-gray-500/20 text-gray-400',
  REVERSED: 'bg-purple-500/20 text-purple-400',
  EXPIRED: 'bg-gray-500/20 text-gray-400',
}

// ─── Trade row ────────────────────────────────────────────────────────────────

function ItemList({ items, label }: { items: Trade['items']; label: string }) {
  if (items.length === 0) {
    return (
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          {label}
        </p>
        <p className="text-sm text-gray-600">—</p>
      </div>
    )
  }
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </p>
      <ul className="mt-1 space-y-0.5">
        {items.map((item) => (
          <li key={item.playerId ?? item.defId} className="text-sm text-white">
            {item.name}{' '}
            <span className="text-xs text-gray-500">({item.position})</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface TradeRowProps {
  trade: Trade
  currentTeamId: string
  onChanged: () => void
}

function TradeRow({ trade, currentTeamId, onChanged }: TradeRowProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const iAmProposer = trade.proposerTeamId === currentTeamId
  const mine = trade.items.filter(
    (i) =>
      i.fromTeamId ===
      (iAmProposer ? trade.proposerTeamId : trade.recipientTeamId),
  )
  const theirs = trade.items.filter(
    (i) =>
      i.fromTeamId ===
      (iAmProposer ? trade.recipientTeamId : trade.proposerTeamId),
  )
  const otherTeamName = iAmProposer
    ? trade.recipientTeamName
    : trade.proposerTeamName

  const run = async (
    action: () => Promise<{ ok: boolean; error?: string }>,
  ) => {
    setBusy(true)
    setError(null)
    const result = await action()
    setBusy(false)
    if (!result.ok) {
      setError(result.error ?? 'Something went wrong.')
      return
    }
    onChanged()
  }

  return (
    <div className="rounded-xl border border-gray-700 bg-gray-800/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">
            {iAmProposer ? 'You' : trade.proposerTeamName} ↔{' '}
            {iAmProposer ? otherTeamName : 'You'}
          </p>
          <p className="text-xs text-gray-500">
            {new Date(trade.createdAt).toLocaleDateString()} at{' '}
            {new Date(trade.createdAt).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </p>
        </div>
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS_STYLES[trade.status] ?? 'bg-gray-500/20 text-gray-400'}`}
        >
          {trade.status}
          {trade.status === 'ACCEPTED' && trade.reversedAt && ' (reversed)'}
        </span>
      </div>

      {trade.message && (
        <p className="mt-2 text-sm italic text-gray-400">"{trade.message}"</p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-4">
        <ItemList items={mine} label="You give" />
        <ItemList items={theirs} label="You receive" />
      </div>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      {trade.status === 'PENDING' && (
        <div className="mt-3 flex items-center gap-2">
          {!iAmProposer && (
            <>
              <button
                onClick={() => run(() => acceptTrade(trade.tradeId))}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:opacity-40"
              >
                {busy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Check size={14} />
                )}
                Accept
              </button>
              <button
                onClick={() => run(() => declineTrade(trade.tradeId))}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg bg-gray-700 px-3 py-1.5 text-sm font-medium text-gray-200 transition-colors hover:bg-gray-600 disabled:opacity-40"
              >
                <X size={14} />
                Decline
              </button>
            </>
          )}
          {iAmProposer && (
            <button
              onClick={() => run(() => cancelTrade(trade.tradeId))}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg bg-gray-700 px-3 py-1.5 text-sm font-medium text-gray-200 transition-colors hover:bg-gray-600 disabled:opacity-40"
            >
              {busy ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <X size={14} />
              )}
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function TradesPage() {
  const {
    teams,
    loading: teamsLoading,
    currentTeam,
    currentTeamId,
  } = useCurrentTeam()
  const { proposeFor, recipientTeamId } = Route.useSearch()

  const [trades, setTrades] = useState<Array<Trade>>([])
  const [loading, setLoading] = useState(false)
  const [refetchToken, setRefetchToken] = useState(0)
  const [composerOpen, setComposerOpen] = useState(false)

  const leagueId = currentTeam?.leagueId ?? null

  useEffect(() => {
    if (leagueId == null) {
      setTrades([])
      return
    }
    let cancelled = false
    setLoading(true)
    getLeagueTrades(leagueId, undefined, 100).then((result) => {
      if (cancelled) return
      setTrades(result)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [leagueId, refetchToken])

  // Deep-linked from a player card — open the composer pre-filled, once.
  const appliedDeepLink = useRef(false)
  useEffect(() => {
    if (appliedDeepLink.current) return
    if (proposeFor && recipientTeamId) {
      setComposerOpen(true)
      appliedDeepLink.current = true
    }
  }, [proposeFor, recipientTeamId])

  if (!teamsLoading && teams.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-950 px-4 text-center">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gray-800">
          <Users size={32} className="text-gray-600" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-white">
          No fantasy teams yet
        </h2>
        <p className="mb-6 max-w-sm text-sm text-gray-400">
          Create a league or import one from Sleeper or ESPN before you can
          trade.
        </p>
        <div className="flex items-center gap-3">
          <Link
            to="/create-league"
            className="rounded-lg bg-green-600 px-5 py-2.5 font-semibold text-white transition-colors hover:bg-green-500"
          >
            New League
          </Link>
          <Link
            to="/import-league"
            className="rounded-lg border border-gray-700 bg-gray-800 px-5 py-2.5 font-semibold text-gray-200 transition-colors hover:bg-gray-700"
          >
            Import League
          </Link>
        </div>
      </div>
    )
  }

  if (currentTeam?.isImported) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-950 px-4 text-center">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gray-800">
          <ArrowLeftRight size={32} className="text-gray-600" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-white">
          Trades aren't available here
        </h2>
        <p className="max-w-sm text-sm text-gray-400">
          {currentTeam.leagueName} is synced from an import, so trades happen on
          its original provider instead.
        </p>
      </div>
    )
  }

  const needsResponse = trades.filter(
    (t) => t.status === 'PENDING' && t.recipientTeamId === currentTeamId,
  )
  const sentByYou = trades.filter(
    (t) => t.status === 'PENDING' && t.proposerTeamId === currentTeamId,
  )
  const history = trades.filter((t) => t.status !== 'PENDING')

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="border-b border-gray-700 bg-gray-900 px-4 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white">Trades</h1>
            <p className="text-sm text-gray-400">{currentTeam?.leagueName}</p>
          </div>
          <div className="flex items-center gap-3">
            <TeamSwitcher />
            <button
              onClick={() => setComposerOpen(true)}
              disabled={!currentTeamId}
              className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:opacity-40"
            >
              <Plus size={16} />
              Propose Trade
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-6 sm:px-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 text-gray-400">
            <Loader2 size={24} className="animate-spin" />
            <span className="text-sm">Loading trades…</span>
          </div>
        ) : (
          <>
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-gray-400">
                <Clock size={14} />
                Needs your response ({needsResponse.length})
              </h2>
              {needsResponse.length === 0 ? (
                <p className="text-sm text-gray-600">Nothing waiting on you.</p>
              ) : (
                <div className="space-y-3">
                  {needsResponse.map((t) => (
                    <TradeRow
                      key={t.tradeId}
                      trade={t}
                      currentTeamId={currentTeamId ?? ''}
                      onChanged={() => setRefetchToken((n) => n + 1)}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-400">
                Sent by you ({sentByYou.length})
              </h2>
              {sentByYou.length === 0 ? (
                <p className="text-sm text-gray-600">No pending offers.</p>
              ) : (
                <div className="space-y-3">
                  {sentByYou.map((t) => (
                    <TradeRow
                      key={t.tradeId}
                      trade={t}
                      currentTeamId={currentTeamId ?? ''}
                      onChanged={() => setRefetchToken((n) => n + 1)}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-400">
                History
              </h2>
              {history.length === 0 ? (
                <p className="text-sm text-gray-600">No past trades yet.</p>
              ) : (
                <div className="space-y-3">
                  {history.map((t) => (
                    <TradeRow
                      key={t.tradeId}
                      trade={t}
                      currentTeamId={currentTeamId ?? ''}
                      onChanged={() => setRefetchToken((n) => n + 1)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {composerOpen && leagueId != null && currentTeamId && (
        <TradeComposerModal
          leagueId={leagueId}
          myTeamId={currentTeamId}
          initialRecipientTeamId={recipientTeamId}
          initialProposeFor={proposeFor}
          onClose={() => setComposerOpen(false)}
          onProposed={() => setRefetchToken((n) => n + 1)}
        />
      )}
    </div>
  )
}
