import type { LiveGame } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useLiveGames } from '@/lib/useLiveGames'
import { cn } from '@/lib/utils'

// Below this, the list fits on screen without scrolling, so the loop
// animation (and its doubled card list) would just be wasted motion.
const MIN_GAMES_TO_SCROLL = 5

function formatPeriod(period: number): string {
  return period <= 4 ? `Q${period}` : 'OT'
}

/** "Q3 8:42", "HALF", "FINAL", or the kickoff time for a game that hasn't started. */
function formatGameLabel(game: LiveGame): string {
  if (game.game_state === 'post') return 'FINAL'
  if (game.game_state === 'pre') {
    return new Date(game.game_datetime).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    })
  }
  if (game.game_status === 'STATUS_HALFTIME') return 'HALF'
  return `${formatPeriod(game.period)} ${game.gameclock}`.trim()
}

function GameCard({ game }: { game: LiveGame }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2 border-r border-gray-700 text-sm whitespace-nowrap flex-shrink-0">
      <span className="font-semibold text-white">{game.away_team}</span>
      <span className="text-gray-300">{game.away_score}</span>
      <span className="text-gray-500">@</span>
      <span className="font-semibold text-white">{game.home_team}</span>
      <span className="text-gray-300">{game.home_score}</span>
      <span className="text-xs text-gray-400">{formatGameLabel(game)}</span>
    </div>
  )
}

/**
 * Horizontal strip of today's NFL games, pinned below the header. Hidden
 * entirely when logged out (so it never fires a request that would just come
 * back 403 — see LIVE_TICKER_DESIGN.md's Auth decision) or when there are no
 * games today.
 *
 * Roster highlighting and the live fantasy-point sum land in a later phase;
 * this is scores/clock only.
 */
export default function LiveTickerBanner() {
  const { isAuthenticated } = useAuth()
  const { games } = useLiveGames(isAuthenticated)

  if (!isAuthenticated || games.length === 0) return null

  const shouldScroll = games.length >= MIN_GAMES_TO_SCROLL
  const displayed = shouldScroll ? [...games, ...games] : games

  return (
    <div className="sticky top-16 z-30 overflow-hidden bg-gray-900 border-b border-gray-700">
      <div className={cn('flex w-max', shouldScroll && 'animate-ticker')}>
        {displayed.map((game, i) => (
          <GameCard key={`${game.gameid}-${i}`} game={game} />
        ))}
      </div>
    </div>
  )
}
