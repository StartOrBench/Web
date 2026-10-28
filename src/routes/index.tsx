import { Link, createFileRoute } from '@tanstack/react-router'
import { ResponsiveGridLayout, useContainerWidth } from 'react-grid-layout'
import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart2,
  Minus,
  Plus,
  RefreshCw,
  Star,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'

import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'

import type {
  FantasyStanding,
  NewsArticle,
  RecentTransaction,
  TopPerformer,
  WeeklyMatchup,
} from '@/data/dummy'
import StatCard from '@/components/ui/StatCard'
import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'
import TeamBadge from '@/components/ui/TeamBadge'
import { statusConfig } from '@/lib/playerStatus'
import { getWeeklyTopFive } from '@/lib/api'
import { useTeamRoster } from '@/hooks/useTeamRoster'
import { useNflWeek } from '@/hooks/useNflWeek'
import { useAuth } from '@/context/AuthContext'
import { useCurrentTeam } from '@/context/TeamContext'

export const Route = createFileRoute('/')({
  component: Dashboard,
})


// minW floors keep a widget from being squeezed down to an unreadable sliver —
// each value is roughly the narrowest width its heading + content still fit at.
const DEFAULT_LAYOUTS = {
  lg: [
    { i: 'stats', x: 0, y: 0, w: 12, h: 3, minH: 3, maxH: 3, minW: 6 },
    { i: 'matchup', x: 0, y: 3, w: 4, h: 6, minH: 5, minW: 3 },
    { i: 'standings', x: 4, y: 3, w: 5, h: 6, minH: 5, minW: 3 },
    { i: 'top-performers', x: 9, y: 3, w: 3, h: 6, minH: 5, minW: 2 },
    { i: 'my-lineup', x: 0, y: 9, w: 6, h: 8, minH: 6, minW: 3 },
    { i: 'transactions', x: 6, y: 9, w: 3, h: 8, minH: 5, minW: 2 },
    { i: 'news-feed', x: 9, y: 9, w: 3, h: 8, minH: 5, minW: 2 },
  ],
  md: [
    { i: 'stats', x: 0, y: 0, w: 10, h: 3, minH: 3, minW: 5 },
    { i: 'matchup', x: 0, y: 3, w: 5, h: 6, minW: 3 },
    { i: 'standings', x: 5, y: 3, w: 5, h: 6, minW: 3 },
    { i: 'top-performers', x: 0, y: 9, w: 4, h: 6, minW: 2 },
    { i: 'my-lineup', x: 4, y: 9, w: 6, h: 8, minW: 3 },
    { i: 'transactions', x: 0, y: 15, w: 5, h: 6, minW: 2 },
    { i: 'news-feed', x: 5, y: 15, w: 5, h: 6, minW: 2 },
  ],
  sm: [
    { i: 'stats', x: 0, y: 0, w: 6, h: 4, minW: 3 },
    { i: 'matchup', x: 0, y: 4, w: 6, h: 6, minW: 3 },
    { i: 'standings', x: 0, y: 10, w: 6, h: 6, minW: 3 },
    { i: 'top-performers', x: 0, y: 16, w: 6, h: 6, minW: 3 },
    { i: 'my-lineup', x: 0, y: 22, w: 6, h: 8, minW: 3 },
    { i: 'transactions', x: 0, y: 30, w: 6, h: 6, minW: 3 },
    { i: 'news-feed', x: 0, y: 36, w: 6, h: 6, minW: 3 },
  ],
}

// ─── Parked widgets ───────────────────────────────────────────────────────────
// News is out of scope for now. Its widget, its page and its dummy data all stay
// where they are — this set is the only thing keeping it off the dashboard, so
// emptying it puts the widget back in its original slot.

const PARKED_WIDGETS = new Set(['news-feed'])

// Filtered rather than deleted so the parked widget's placement survives, and so
// the grid isn't handed layout entries with no matching child.
const VISIBLE_LAYOUTS = Object.fromEntries(
  Object.entries(DEFAULT_LAYOUTS).map(([breakpoint, items]) => [
    breakpoint,
    items.filter((item) => !PARKED_WIDGETS.has(item.i)),
  ]),
) as typeof DEFAULT_LAYOUTS

// ─── Widget: Stats Row ────────────────────────────────────────────────────────

function StatsWidget() {
  const { user } = useAuth()
  const week = useNflWeek()
  const { currentTeam } = useCurrentTeam()

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 h-full">
      <StatCard
        label="Record"
        value={currentTeam ? `${currentTeam.wins}-${currentTeam.losses}` : '0-0'}
        subValue={currentTeam ? currentTeam.leagueName : 'No team selected'}
        icon={Trophy}
        iconColor="text-yellow-400"
      />
      <StatCard
        label="Points For"
        value={currentTeam ? currentTeam.totPoints.toFixed(1) : '0.0'}
        subValue="Season total"
        icon={TrendingUp}
        iconColor="text-green-400"
        trend="up"
      />
      <StatCard
        label="Projected Pts"
        value="0.0"
        subValue={`Week ${week} lineup`}
        icon={Zap}
        iconColor="text-blue-400"
      />
      <StatCard
        label="League Rank"
        value="—"
        subValue={user ? 'Standings not available yet' : 'No league'}
        icon={Users}
        iconColor="text-purple-400"
      />
    </div>
  )
}

function EmptyWidget({ message }: { message: string }) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <p className="text-sm text-gray-500">{message}</p>
    </div>
  )
}

// ─── Widget: Current Matchup ──────────────────────────────────────────────────

function MatchupWidget() {
  const week = useNflWeek()
  // No matchup endpoint yet.
  const matchups: Array<WeeklyMatchup> = []
  const matchup = matchups.at(0)

  if (!matchup) {
    return (
      <div className="h-full flex flex-col">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4 flex items-center gap-2">
          <Activity size={14} />
          Week {week} Matchup
        </h3>
        <EmptyWidget message="No matchup available" />
      </div>
    )
  }

  const diff = matchup.homeScore - matchup.awayScore
  const isWinning = diff > 0

  return (
    <div className="h-full flex flex-col">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4 flex items-center gap-2">
        <Activity size={14} />
        Week {week} Matchup
      </h3>

      <div className="flex-1 flex flex-col justify-center">
        {/* Score */}
        <div className="flex items-center justify-between mb-6">
          <div className="text-center flex-1">
            <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-lg mx-auto mb-2">
              {matchup.homeOwner.charAt(0)}
            </div>
            <p className="text-xs text-gray-400 mb-1">{matchup.homeOwner}</p>
            <p className="text-sm font-semibold text-white truncate">{matchup.homeTeam}</p>
          </div>

          <div className="text-center px-4">
            <div className="flex items-center gap-3">
              <span className={`text-3xl font-black ${isWinning ? 'text-green-400' : 'text-red-400'}`}>
                {matchup.homeScore.toFixed(1)}
              </span>
              <span className="text-gray-500 font-bold">vs</span>
              <span className="text-3xl font-black text-gray-300">
                {matchup.awayScore.toFixed(1)}
              </span>
            </div>
            <span className={`text-xs font-bold mt-1 block ${isWinning ? 'text-green-400' : 'text-red-400'}`}>
              {isWinning ? `Winning by ${diff.toFixed(1)}` : `Losing by ${Math.abs(diff).toFixed(1)}`}
            </span>
          </div>

          <div className="text-center flex-1">
            <div className="w-12 h-12 rounded-full bg-orange-600 flex items-center justify-center text-white font-bold text-lg mx-auto mb-2">
              {matchup.awayOwner.charAt(0)}
            </div>
            <p className="text-xs text-gray-400 mb-1">{matchup.awayOwner}</p>
            <p className="text-sm font-semibold text-white truncate">{matchup.awayTeam}</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="relative h-2 bg-gray-700 rounded-full overflow-hidden mb-4">
          <div
            className="absolute left-0 top-0 h-full bg-green-500 rounded-full transition-all"
            style={{
              width: `${(matchup.homeScore / (matchup.homeScore + matchup.awayScore)) * 100}%`,
            }}
          />
        </div>

        <Link
          to="/my-team"
          className="flex items-center justify-center gap-2 py-2 px-4 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm text-gray-200 transition-colors"
        >
          View Lineup <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  )
}

// ─── Widget: Standings ────────────────────────────────────────────────────────

function StandingsWidget() {
  // No standings endpoint yet.
  const standings: Array<FantasyStanding> = []

  return (
    <div className="h-full flex flex-col">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3 flex items-center gap-2">
        <Trophy size={14} />
        League Standings
      </h3>
      {standings.length === 0 ? (
        <EmptyWidget message="No standings available" />
      ) : (
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-gray-500 border-b border-gray-700">
                <th className="text-left pb-2 font-medium">#</th>
                <th className="text-left pb-2 font-medium">Team</th>
                <th className="text-center pb-2 font-medium">W-L</th>
                <th className="text-right pb-2 font-medium">PF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {standings.map((team) => {
                const isMe = team.owner === 'You'
                return (
                  <tr
                    key={team.rank}
                    className={`${isMe ? 'bg-green-500/10' : ''} hover:bg-gray-700/50 transition-colors`}
                  >
                    <td className="py-2 pr-2">
                      <span className={`font-bold ${team.rank <= 3 ? 'text-yellow-400' : 'text-gray-400'}`}>
                        {team.rank}
                      </span>
                    </td>
                    <td className="py-2">
                      <div>
                        <p className={`font-semibold truncate ${isMe ? 'text-green-400' : 'text-white'}`}>
                          {isMe ? `★ ${team.teamName}` : team.teamName}
                        </p>
                        <p className="text-gray-500">{team.owner}</p>
                      </div>
                    </td>
                    <td className="py-2 text-center text-gray-300">
                      {team.wins}-{team.losses}
                    </td>
                    <td className="py-2 text-right text-gray-300">
                      {team.pointsFor.toFixed(0)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Widget: Top Performers ────────────────────────────────────────────────────

function TopPerformersWidget() {
  const currentWeek = useNflWeek()
  const [performers, setPerformers] = useState<Array<TopPerformer>>([])
  const [week, setWeek] = useState(currentWeek)
  const [loading, setLoading] = useState(false)
  // The live week lands a tick after the calendar estimate, so the widget has to
  // follow it — but only until the user steps the week themselves, or their
  // choice would be yanked back out from under them.
  const stepped = useRef(false)

  useEffect(() => {
    if (!stepped.current) setWeek(currentWeek)
  }, [currentWeek])

  const step = (delta: number) => {
    stepped.current = true
    setWeek((w) => Math.min(18, Math.max(1, w + delta)))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getWeeklyTopFive(week).then((results) => {
      if (cancelled) return
      // Replace even when empty, so a week without stats doesn't keep the last week's list.
      setPerformers(
        results.map((r, i) => ({
          rank: i + 1,
          playerName: r.fullName,
          position: r.position,
          teamKey: r.team,
          points: Number(r.fantasyPoints),
          headshotUrl: r.headshotUrl ?? '',
        })),
      )
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [week])

  return (
    <div className="h-full flex flex-col">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3 flex items-center gap-2">
        <Star size={14} />
        Top Performers
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => step(-1)}
            disabled={week <= 1 || loading}
            className="text-gray-600 hover:text-gray-400 disabled:opacity-30 transition-colors text-xs px-1"
          >
            ‹
          </button>
          <span className="text-gray-600 normal-case font-normal text-xs">Wk {week}</span>
          <button
            onClick={() => step(1)}
            disabled={week >= 18 || loading}
            className="text-gray-600 hover:text-gray-400 disabled:opacity-30 transition-colors text-xs px-1"
          >
            ›
          </button>
        </div>
      </h3>
      {performers.length === 0 ? (
        <EmptyWidget message={loading ? 'Loading…' : `No stats for week ${week}`} />
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2">
          {performers.map((p) => (
            <div key={p.rank} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-700/50 transition-colors">
              <span className={`text-xs font-bold w-4 ${p.rank === 1 ? 'text-yellow-400' : 'text-gray-500'}`}>
                {p.rank}
              </span>
              <PlayerHeadshot src={p.headshotUrl} alt={p.playerName} size={36} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{p.playerName}</p>
                <div className="flex items-center gap-1 mt-0.5">
                  <PositionBadge position={p.position} />
                  <TeamBadge teamKey={p.teamKey} />
                </div>
              </div>
              <span className="text-sm font-bold text-green-400 flex-shrink-0">{p.points.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Widget: My Lineup ────────────────────────────────────────────────────────

function MyLineupWidget() {
  const { user } = useAuth()
  const { currentTeamId } = useCurrentTeam()
  const { players, loading } = useTeamRoster(currentTeamId)

  // The widget only shows who's starting, per the flag on the roster row.
  // (My Team re-derives slots by position instead — see `assignSlots` there.)
  const starters = players.filter((p) => p.isStarter)

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
          <BarChart2 size={14} />
          My Lineup
        </h3>
        {user && (
          <Link
            to="/my-team"
            className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 transition-colors"
          >
            Manage <ArrowRight size={12} />
          </Link>
        )}
      </div>

      {!user ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-500">No roster available</p>
        </div>
      ) : loading ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-500">Loading…</p>
        </div>
      ) : starters.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-500">No roster available</p>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto space-y-1">
            {starters.map((player) => {
              const { icon: StatusIcon, color } = statusConfig[player.status]
              return (
                <div
                  key={player.id}
                  className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-700/50 transition-colors"
                >
                  <span className="text-xs text-gray-500 w-10 flex-shrink-0 font-mono">{player.slot}</span>
                  <PlayerHeadshot src={player.headshotUrl} alt={player.name} size={32} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{player.name}</p>
                    <div className="flex items-center gap-1">
                      <PositionBadge position={player.position} />
                      {player.teamKey && <TeamBadge teamKey={player.teamKey} />}
                    </div>
                  </div>
                  <StatusIcon size={14} className={`flex-shrink-0 ${color}`} />
                  <span className="text-sm font-bold text-white flex-shrink-0 w-12 text-right">
                    {player.projectedPoints.toFixed(1)}
                  </span>
                </div>
              )
            })}
          </div>
          <div className="mt-2 pt-2 border-t border-gray-700 flex justify-between text-xs text-gray-400">
            <span>Projected Total</span>
            <span className="font-bold text-white">
              {starters.reduce((s, p) => s + p.projectedPoints, 0).toFixed(1)} pts
            </span>
          </div>
        </>
      )}
    </div>
  )
}

// ─── Widget: Recent Transactions ─────────────────────────────────────────────

const txTypeConfig = {
  add: { icon: Plus, color: 'text-green-400 bg-green-400/10', label: 'Added' },
  drop: { icon: Minus, color: 'text-red-400 bg-red-400/10', label: 'Dropped' },
  trade: { icon: ArrowLeftRight, color: 'text-blue-400 bg-blue-400/10', label: 'Traded' },
}

function TransactionsWidget() {
  // No transactions endpoint yet.
  const transactions: Array<RecentTransaction> = []

  return (
    <div className="h-full flex flex-col">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3 flex items-center gap-2">
        <RefreshCw size={14} />
        Recent Moves
      </h3>
      {transactions.length === 0 ? (
        <EmptyWidget message="No recent moves" />
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2">
          {transactions.map((tx) => {
            const { icon: TxIcon, color, label } = txTypeConfig[tx.type]
            const date = new Date(tx.timestamp)
            return (
              <div key={tx.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-700/50 transition-colors">
                <div className={`p-1.5 rounded-md flex-shrink-0 ${color}`} title={label}>
                  <TxIcon size={12} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {label} · {tx.playerName}
                  </p>
                  <div className="flex items-center gap-1">
                    <PositionBadge position={tx.position} />
                    <TeamBadge teamKey={tx.teamKey} />
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-gray-500">
                    {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const categoryColors = {
  injury: 'text-red-400 bg-red-400/10',
  trade: 'text-blue-400 bg-blue-400/10',
  analysis: 'text-purple-400 bg-purple-400/10',
  waiver: 'text-green-400 bg-green-400/10',
}

// ─── Widget: News Feed ────────────────────────────────────────────────────────

function NewsFeedWidget() {
  // No news endpoint yet.
  const news: Array<NewsArticle> = []

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
          <Activity size={14} />
          Latest News
        </h3>
        <Link
          to="/news"
          className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 transition-colors"
        >
          All <ArrowRight size={12} />
        </Link>
      </div>
      {news.length === 0 ? (
        <EmptyWidget message="No news available" />
      ) : (
        <div className="flex-1 overflow-y-auto space-y-3">
          {news.slice(0, 4).map((article) => (
            <div key={article.id} className="p-2 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
              <div className="flex items-center gap-1.5 mb-1">
                <span className={`text-xs font-semibold px-1.5 py-0.5 rounded capitalize ${categoryColors[article.category]}`}>
                  {article.category}
                </span>
              </div>
              <p className="text-xs font-semibold text-white leading-snug line-clamp-2">
                {article.title}
              </p>
              <p className="text-xs text-gray-500 mt-1">{article.source}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

const widgetMap: Record<string, React.ReactNode> = {
  stats: <StatsWidget />,
  matchup: <MatchupWidget />,
  standings: <StandingsWidget />,
  'top-performers': <TopPerformersWidget />,
  'my-lineup': <MyLineupWidget />,
  transactions: <TransactionsWidget />,
  'news-feed': <NewsFeedWidget />,
}

const visibleWidgets = Object.entries(widgetMap).filter(([key]) => !PARKED_WIDGETS.has(key))

function Dashboard() {
  const [layouts, setLayouts] = useState(VISIBLE_LAYOUTS)
  const { width, containerRef } = useContainerWidth()
  const week = useNflWeek()
  // Weeks 15-17 are the standard fantasy playoff window; before that the header
  // shouldn't claim a phase the league isn't in.
  const phase = week >= 15 ? 'Fantasy playoffs' : 'Regular season'

  return (
    <div className="min-h-screen bg-gray-950 p-4" ref={containerRef}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white">Dashboard</h1>
          <p className="text-sm text-gray-400 mt-0.5">Week {week} · {phase} · Drag widgets to rearrange</p>
        </div>
        <button
          onClick={() => setLayouts(VISIBLE_LAYOUTS)}
          className="flex items-center gap-2 text-xs px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition-colors border border-gray-700"
        >
          <RefreshCw size={12} />
          Reset Layout
        </button>
      </div>

      {width > 0 && (
        <ResponsiveGridLayout
          width={width}
          className="layout"
          layouts={layouts}
          breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
          cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
          rowHeight={60}
          onLayoutChange={(_layout, allLayouts) => setLayouts(allLayouts as typeof VISIBLE_LAYOUTS)}
          dragConfig={{ handle: '.drag-handle' }}
          margin={[12, 12]}
        >
          {visibleWidgets.map(([key, widget]) => (
            <div
              key={key}
              className="bg-gray-800 rounded-xl border border-gray-700 shadow-lg overflow-hidden flex flex-col"
            >
              {/* Drag handle strip */}
              <div className="drag-handle h-1.5 w-full bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 cursor-grab active:cursor-grabbing flex-shrink-0 hover:from-green-700 hover:via-green-600 hover:to-green-700 transition-colors" />
              <div className="flex-1 p-4 overflow-hidden min-h-0">
                {widget}
              </div>
            </div>
          ))}
        </ResponsiveGridLayout>
      )}
    </div>
  )
}
