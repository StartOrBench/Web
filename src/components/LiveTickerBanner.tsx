import { useEffect, useState } from 'react'

import type { FantasyRosterEntry, LiveGame } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useCurrentTeam } from '@/context/TeamContext'
import { useLiveGames } from '@/lib/useLiveGames'
import { useLiveFantasyPoints } from '@/lib/useLiveFantasyPoints'
import { getFantasyRosterByTeam } from '@/lib/api'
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
    return new Date(game.game_datetime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  }
  if (game.game_status === 'STATUS_HALFTIME') return 'HALF'
  return `${formatPeriod(game.period)} ${game.gameclock}`.trim()
}

function isTeamInGame(teamAbbr: string | null, game: LiveGame): boolean {
  return teamAbbr === game.home_team || teamAbbr === game.away_team
}

/**
 * Live fantasy point total for the roster's starters that belong to one of
 * this game's two teams. Bench players don't count — they're not scoring for
 * the fantasy team right now, so they'd make "Your: X.X pts" misleading.
 */
function sumStarterPoints(
  game: LiveGame,
  starters: Array<FantasyRosterEntry>,
  playerPoints: Map<string, number>,
  defensePoints: Map<string, number>,
): number {
  let total = 0
  for (const entry of starters) {
    if (!isTeamInGame(entry.teamAbbr, game)) continue
    if (entry.playerId) total += playerPoints.get(entry.playerId) ?? 0
    else if (entry.defId && entry.teamAbbr) total += defensePoints.get(entry.teamAbbr) ?? 0
  }
  return total
}

interface GameCardProps {
  game: LiveGame
  isHighlighted: boolean
  yourPoints: number | null
}

function GameCard({ game, isHighlighted, yourPoints }: GameCardProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 px-4 py-2 border-r border-gray-700 text-sm whitespace-nowrap flex-shrink-0',
        isHighlighted && 'bg-yellow-500/10 border-b-2 border-b-yellow-500',
      )}
    >
      {isHighlighted && <span className="text-yellow-500">★</span>}
      <span className="font-semibold text-white">{game.away_team}</span>
      <span className="text-gray-300">{game.away_score}</span>
      <span className="text-gray-500">@</span>
      <span className="font-semibold text-white">{game.home_team}</span>
      <span className="text-gray-300">{game.home_score}</span>
      <span className="text-xs text-gray-400">{formatGameLabel(game)}</span>
      {isHighlighted && yourPoints != null && (
        <span className="text-xs font-semibold text-yellow-500">Your: {yourPoints.toFixed(1)}</span>
      )}
    </div>
  )
}

/**
 * Horizontal strip of today's NFL games, pinned below the header. Hidden
 * entirely when logged out (so it never fires a request that would just come
 * back 403 — see LIVE_TICKER_DESIGN.md's Auth decision) or when there are no
 * games today.
 *
 * Games touching the currently-selected fantasy team's starters are marked
 * with a star and show a live point total for them.
 */
export default function LiveTickerBanner() {
  const { isAuthenticated } = useAuth()
  const { currentTeamId } = useCurrentTeam()
  const { games } = useLiveGames(isAuthenticated)

  const [roster, setRoster] = useState<Array<FantasyRosterEntry>>([])

  useEffect(() => {
    if (!currentTeamId) {
      setRoster([])
      return
    }

    let cancelled = false
    getFantasyRosterByTeam(currentTeamId).then((entries) => {
      if (!cancelled) setRoster(entries)
    })

    return () => {
      cancelled = true
    }
  }, [currentTeamId])

  // Every game in a day's scoreboard shares the same NFL week, so the first
  // row is as good a source for season/week as any — no separate "what week
  // is it" lookup needed (see LIVE_TICKER_DESIGN.md's Data Sources section).
  const season = games[0]?.season ?? null
  const week = games[0]?.week ?? null
  const { playerPoints, defensePoints } = useLiveFantasyPoints(season, week)

  if (!isAuthenticated || games.length === 0) return null

  const starters = roster.filter((entry) => entry.isStarter)

  const shouldScroll = games.length >= MIN_GAMES_TO_SCROLL
  const displayed = shouldScroll ? [...games, ...games] : games

  return (
    <div className="sticky top-16 z-30 overflow-hidden bg-gray-900 border-b border-gray-700">
      <div className={cn('flex w-max', shouldScroll && 'animate-ticker')}>
        {displayed.map((game, i) => {
          const isHighlighted = starters.some((entry) => isTeamInGame(entry.teamAbbr, game))
          return (
            <GameCard
              key={`${game.gameid}-${i}`}
              game={game}
              isHighlighted={isHighlighted}
              yourPoints={isHighlighted ? sumStarterPoints(game, starters, playerPoints, defensePoints) : null}
            />
          )
        })}
      </div>
    </div>
  )
}
