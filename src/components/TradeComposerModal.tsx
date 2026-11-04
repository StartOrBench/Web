import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Loader2, X } from 'lucide-react'

import type { MyTeamPlayer } from '@/data/dummy'
import type { ProposeTradeRequest } from '@/lib/api'
import { proposeTrade } from '@/lib/api'
import { useLeagueTeams } from '@/hooks/useLeagueTeams'
import { useTeamRoster } from '@/hooks/useTeamRoster'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'
import PositionBadge from '@/components/ui/PositionBadge'
import TeamBadge from '@/components/ui/TeamBadge'

interface Props {
  leagueId: number
  myTeamId: string
  /** Pre-selects the recipient — set when the composer was opened from a specific player's card. */
  initialRecipientTeamId?: string | null
  /** A player/def id to pre-check into "receive" once the recipient's roster loads. */
  initialProposeFor?: string | null
  onClose: () => void
  /** The trade was sent — the caller should refetch its trade list. */
  onProposed: () => void
}

function toAssets(
  ids: Set<string>,
  players: Array<MyTeamPlayer>,
): { playerIds: Array<string>; defIds: Array<string> } {
  const playerIds: Array<string> = []
  const defIds: Array<string> = []
  for (const player of players) {
    if (!ids.has(player.id)) continue
    ;(player.position === 'DEF' ? defIds : playerIds).push(player.id)
  }
  return { playerIds, defIds }
}

function RosterChecklist({
  players,
  loading,
  selected,
  onToggle,
  emptyLabel,
}: {
  players: Array<MyTeamPlayer>
  loading: boolean
  selected: Set<string>
  onToggle: (id: string) => void
  emptyLabel: string
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-gray-500">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Loading roster…</span>
      </div>
    )
  }
  if (players.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-gray-500">{emptyLabel}</p>
    )
  }
  return (
    <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
      {players.map((player) => {
        const isChecked = selected.has(player.id)
        return (
          <label
            key={player.id}
            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
              isChecked
                ? 'border-green-500/50 bg-green-500/10'
                : 'border-gray-700 bg-gray-800/60 hover:bg-gray-800'
            }`}
          >
            <input
              type="checkbox"
              checked={isChecked}
              onChange={() => onToggle(player.id)}
              className="h-4 w-4 flex-shrink-0 rounded border-gray-600 bg-gray-700 text-green-500 focus:ring-green-500"
            />
            <PlayerHeadshot
              src={player.headshotUrl}
              alt={player.name}
              size={32}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {player.name}
              </p>
              <div className="flex items-center gap-1.5">
                <PositionBadge position={player.position} />
                <TeamBadge teamKey={player.teamKey} size={14} />
              </div>
            </div>
          </label>
        )
      })}
    </div>
  )
}

export default function TradeComposerModal({
  leagueId,
  myTeamId,
  initialRecipientTeamId,
  initialProposeFor,
  onClose,
  onProposed,
}: Props) {
  const { teams } = useLeagueTeams(leagueId)
  const otherTeams = teams.filter((t) => t.userTeamId !== myTeamId)

  const [recipientTeamId, setRecipientTeamId] = useState<string | null>(
    initialRecipientTeamId &&
      otherTeams.some((t) => t.userTeamId === initialRecipientTeamId)
      ? initialRecipientTeamId
      : null,
  )
  // otherTeams isn't known until useLeagueTeams loads, so confirm the pre-selection once it's in.
  useEffect(() => {
    if (recipientTeamId) return
    if (
      initialRecipientTeamId &&
      otherTeams.some((t) => t.userTeamId === initialRecipientTeamId)
    ) {
      setRecipientTeamId(initialRecipientTeamId)
    }
  }, [otherTeams, initialRecipientTeamId, recipientTeamId])

  const { players: myRoster, loading: myLoading } = useTeamRoster(myTeamId)
  const { players: theirRoster, loading: theirLoading } =
    useTeamRoster(recipientTeamId)

  const [giveIds, setGiveIds] = useState<Set<string>>(new Set())
  const [receiveIds, setReceiveIds] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-checks the deep-linked player into "receive" exactly once, the first time it shows up
  // in the loaded roster — so switching the recipient away and back doesn't re-force a check
  // the user deliberately removed.
  const appliedProposeFor = useRef(false)
  useEffect(() => {
    if (appliedProposeFor.current) return
    if (!initialProposeFor) return
    if (theirRoster.some((p) => p.id === initialProposeFor)) {
      setReceiveIds((prev) => new Set(prev).add(initialProposeFor))
      appliedProposeFor.current = true
    }
  }, [theirRoster, initialProposeFor])

  // Switching recipients clears the receive side — it was checked against the previous team's roster.
  const handleRecipientChange = (teamId: string) => {
    setRecipientTeamId(teamId)
    setReceiveIds(new Set())
    setError(null)
  }

  const toggleGive = (id: string) => {
    setGiveIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const toggleReceive = (id: string) => {
    setReceiveIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const totalSelected = giveIds.size + receiveIds.size
  const canSubmit = recipientTeamId != null && totalSelected > 0 && !submitting

  const handleSubmit = async () => {
    if (!recipientTeamId) return
    setSubmitting(true)
    setError(null)

    const request: ProposeTradeRequest = {
      recipientTeamId,
      give: toAssets(giveIds, myRoster),
      receive: toAssets(receiveIds, theirRoster),
      message: message.trim() || undefined,
    }

    const result = await proposeTrade(leagueId, request)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onProposed()
    onClose()
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Propose a trade"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-3xl rounded-xl border border-gray-700 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-700 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <ArrowLeftRight size={18} className="text-green-400" />
            Propose Trade
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {/* Recipient picker */}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Trade with
            </label>
            <select
              value={recipientTeamId ?? ''}
              onChange={(e) => handleRecipientChange(e.target.value)}
              className="w-full rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="" disabled>
                Select a team…
              </option>
              {otherTeams.map((team) => (
                <option key={team.userTeamId} value={team.userTeamId}>
                  {team.teamName} ({team.ownerName})
                </option>
              ))}
            </select>
          </div>

          {/* Give / Receive columns */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-300">
                You give
              </h3>
              <RosterChecklist
                players={myRoster}
                loading={myLoading}
                selected={giveIds}
                onToggle={toggleGive}
                emptyLabel="Your roster is empty."
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-300">
                You receive
              </h3>
              {recipientTeamId ? (
                <RosterChecklist
                  players={theirRoster}
                  loading={theirLoading}
                  selected={receiveIds}
                  onToggle={toggleReceive}
                  emptyLabel="That team's roster is empty."
                />
              ) : (
                <p className="py-10 text-center text-sm text-gray-500">
                  Pick a team to see their roster.
                </p>
              )}
            </div>
          </div>

          {/* Message */}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Message (optional)
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Say something about the offer…"
              className="w-full resize-none rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-gray-700 px-5 py-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-300 transition-colors hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            Send Trade
          </button>
        </div>
      </div>
    </div>
  )
}
