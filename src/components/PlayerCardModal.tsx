import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, Loader2, Repeat, X } from 'lucide-react'

import type { PlayerCardSeed } from '@/hooks/usePlayerCard'
import PlayerCard from '@/components/PlayerCard'
import { usePlayerCard } from '@/hooks/usePlayerCard'
import { usePlayerTrend } from '@/hooks/usePlayerTrend'

/** The other team in this league that rosters the player shown, if any. */
export interface TradeTarget {
  teamId: string
  teamName: string
  ownerName: string
}

interface Props {
  /** `nfl_players.player_id` of the player to show. */
  playerId: string
  /** Whatever the calling screen already knows, to fill gaps the API can't. */
  seed?: PlayerCardSeed
  onClose: () => void
  /** Set when another team in the viewer's current league rosters this player — shows a Propose Trade action. */
  tradeTarget?: TradeTarget | null
}

/**
 * The broadcast player card in an overlay — what opens when a player is clicked
 * anywhere in the app. Fetching lives in `usePlayerCard`; this only handles the
 * overlay, the three states (loading, loaded, nothing found) and dismissal.
 */
export default function PlayerCardModal({ playerId, seed, onClose, tradeTarget }: Props) {
  const { card, loading, notFound } = usePlayerCard(playerId, seed)
  // A separate request from the card's, so the card paints as soon as its own
  // data lands and the chart fills in underneath rather than holding it back.
  const { trend } = usePlayerTrend(playerId)

  // Escape closes, and the page behind must not scroll while the overlay is up.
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
      aria-label="Player card"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      // Only a click on the backdrop itself dismisses — a click that started on
      // the card and drifted out shouldn't close it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative my-auto">
        <button
          onClick={onClose}
          aria-label="Close player card"
          className="absolute -top-3 -right-3 z-10 rounded-full bg-gray-900 p-2 text-gray-400 shadow-lg ring-1 ring-gray-700 transition-colors hover:text-white"
        >
          <X size={16} />
        </button>

        {card ? (
          <>
            <PlayerCard player={card} trend={trend} />
            {tradeTarget && (
              <div className="mt-2 w-[380px] max-w-full rounded-lg border border-gray-700 bg-gray-900 px-4 py-3">
                <p className="text-xs text-gray-400">
                  Rostered by <span className="font-medium text-white">{tradeTarget.teamName}</span>{' '}
                  ({tradeTarget.ownerName})
                </p>
                <Link
                  to="/trades"
                  search={{ proposeFor: playerId, recipientTeamId: tradeTarget.teamId }}
                  onClick={onClose}
                  className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500"
                >
                  <Repeat size={14} />
                  Propose Trade
                </Link>
              </div>
            )}
          </>
        ) : (
          <div
            className="flex h-[520px] w-[380px] max-w-full flex-col items-center justify-center gap-3 px-8 text-center"
            style={{ backgroundColor: '#14110F' }}
          >
            {loading ? (
              <>
                <Loader2 size={22} className="animate-spin text-gray-500" />
                <p className="text-sm text-gray-500">Loading player…</p>
              </>
            ) : (
              <>
                <AlertCircle size={22} className="text-gray-600" />
                <p className="text-sm text-gray-400">
                  {notFound
                    ? 'No player data found for this selection.'
                    : 'Could not load this player.'}
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
