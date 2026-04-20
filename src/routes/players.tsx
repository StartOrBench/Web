import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Search,
  X,
  Loader2,
  AlertCircle,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Filter,
  Scale,
  Ruler,
  Calendar,
  Star,
  ServerOff,
} from 'lucide-react'

import { searchPlayersByName, type NflPlayer } from '@/lib/api'
import { getTeamBadgeStyle, dummyMyTeam } from '@/data/dummy'
import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'

export const Route = createFileRoute('/players')({
  component: PlayersPage,
})

type SortKey = 'fullName' | 'position' | 'teamKey' | 'experience' | 'weight'
type SortDir = 'asc' | 'desc'
type AvailFilter = 'all' | 'available' | 'rostered'

const POSITIONS = ['All', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'OL', 'DL', 'LB', 'DB']

const NFL_TEAM_KEYS = [
  'ARI', 'ATL', 'BAL', 'BUF', 'CAR', 'CHI', 'CIN', 'CLE',
  'DAL', 'DEN', 'DET', 'GB',  'HOU', 'IND', 'JAX', 'KC',
  'LA',  'LAC', 'LV',  'MIA', 'MIN', 'NE',  'NO',  'NYG',
  'NYJ', 'PHI', 'PIT', 'SEA', 'SF',  'TB',  'TEN', 'WAS',
]

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debouncedValue
}

function SortButton({
  col,
  sortKey,
  dir,
  onSort,
  children,
}: {
  col: SortKey
  sortKey: SortKey
  dir: SortDir
  onSort: (k: SortKey) => void
  children: React.ReactNode
}) {
  const isActive = col === sortKey
  return (
    <button
      onClick={() => onSort(col)}
      className="flex items-center gap-1 hover:text-white transition-colors group"
    >
      {children}
      {isActive ? (
        dir === 'asc' ? (
          <ChevronUp size={12} className="text-green-400" />
        ) : (
          <ChevronDown size={12} className="text-green-400" />
        )
      ) : (
        <ChevronsUpDown size={12} className="opacity-0 group-hover:opacity-50" />
      )}
    </button>
  )
}

function PlayerDetailPanel({
  player,
  onClose,
}: {
  player: NflPlayer
  onClose: () => void
}) {
  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-gray-900 border-l border-gray-700 shadow-2xl z-30 flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between p-4 border-b border-gray-700 sticky top-0 bg-gray-900">
        <h2 className="text-lg font-bold text-white">Player Profile</h2>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
        {/* Headshot + name */}
        <div className="flex items-center gap-4 mb-6">
          <PlayerHeadshot
            src={player.headshotUrl}
            alt={player.fullName}
            size={80}
            className="rounded-xl border-2 border-gray-600"
          />
          <div>
            <h3 className="text-xl font-black text-white">{player.fullName}</h3>
            <div className="flex items-center gap-2 mt-1">
              <PositionBadge position={player.position} />
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-gray-400">#{player.number}</span>
                <span className="text-xs font-semibold font-mono px-1.5 py-0.5 rounded" style={getTeamBadgeStyle(player.teamKey)}>
                  {player.teamKey}
                </span>
              </div>
            </div>
            <span
              className={`inline-block mt-2 text-xs px-2 py-0.5 rounded font-medium ${
                player.active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}
            >
              {player.status}
            </span>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {[
            { label: 'Height', value: player.height, icon: Ruler },
            { label: 'Weight', value: `${player.weight} lbs`, icon: Scale },
            {
              label: 'Experience',
              value: player.experience === 0 ? 'Rookie' : `${player.experience} yr${player.experience !== 1 ? 's' : ''}`,
              icon: Star,
            },
            {
              label: 'Birthdate',
              value: new Date(player.birthdate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
              icon: Calendar,
            },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="bg-gray-800 rounded-lg p-3 border border-gray-700">
              <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                <Icon size={12} />
                <span className="text-xs">{label}</span>
              </div>
              <p className="text-sm font-semibold text-white">{value}</p>
            </div>
          ))}
        </div>

        {/* IDs */}
        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
          <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">API Data</p>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Player ID</span>
              <span className="text-gray-200 font-mono">{player.playerId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Position Category</span>
              <span className="text-gray-200">{player.posCategory}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Team Key</span>
              <span className="text-gray-200">{player.teamKey}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function PlayersPage() {
  const [query, setQuery] = useState('')
  const [players, setPlayers] = useState<NflPlayer[]>([])
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [selectedPlayer, setSelectedPlayer] = useState<NflPlayer | null>(null)
  const [posFilter, setPosFilter] = useState('All')
  const [teamFilter, setTeamFilter] = useState('All')
  const [availFilter, setAvailFilter] = useState<AvailFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('fullName')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const debouncedQuery = useDebounce(query, 400)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSort = useCallback((key: SortKey) => {
    setSortDir((d) => (sortKey === key ? (d === 'asc' ? 'desc' : 'asc') : 'asc'))
    setSortKey(key)
  }, [sortKey])

  useEffect(() => {
    const trimmed = debouncedQuery.trim()
    if (!trimmed) {
      setPlayers([])
      setHasSearched(false)
      setApiError(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setApiError(false)

    searchPlayersByName(trimmed)
      .then((results) => {
        if (!cancelled) {
          setPlayers(results)
          setHasSearched(true)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiError(true)
          setLoading(false)
          setHasSearched(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [debouncedQuery])

  const rosteredNames = new Set(dummyMyTeam.map((p) => p.name))

  const filteredPlayers = players
    .filter((p) => posFilter === 'All' || p.position === posFilter)
    .filter((p) => teamFilter === 'All' || p.teamKey === teamFilter)
    .filter((p) => {
      if (availFilter === 'all') return true
      const isRostered = rosteredNames.has(p.fullName)
      return availFilter === 'rostered' ? isRostered : !isRostered
    })
    .sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      if (sortKey === 'fullName') return mul * a.fullName.localeCompare(b.fullName)
      if (sortKey === 'position') return mul * a.position.localeCompare(b.position)
      if (sortKey === 'teamKey') return mul * a.teamKey.localeCompare(b.teamKey)
      if (sortKey === 'experience') return mul * (a.experience - b.experience)
      if (sortKey === 'weight') return mul * (a.weight - b.weight)
      return 0
    })

  return (
    <div className="min-h-screen bg-gray-950">
      <div className={`flex flex-col h-full ${selectedPlayer ? 'pr-0 sm:pr-96' : ''} transition-all`}>
        {/* Page header */}
        <div className="bg-gray-900 border-b border-gray-700 px-4 sm:px-6 py-4">
          <h1 className="text-2xl font-black text-white mb-1">Players</h1>
          <p className="text-sm text-gray-400">
            Search NFL players by name, then filter by position, team, or availability
          </p>

          {/* Search input */}
          <div className="relative mt-4">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search players by name (e.g. Mahomes, Jefferson…)"
              className="w-full pl-10 pr-10 py-3 bg-gray-800 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all text-sm"
              autoFocus
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('')
                  inputRef.current?.focus()
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filter bar - always visible */}
          <div className="mt-3 space-y-2">
            {/* Position pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 items-center">
              <Filter size={13} className="text-gray-500 flex-shrink-0" />
              {POSITIONS.map((pos) => {
                const count =
                  hasSearched && !loading
                    ? pos === 'All'
                      ? players.length
                      : players.filter((p) => p.position === pos).length
                    : null
                if (hasSearched && !loading && pos !== 'All' && count === 0) return null
                return (
                  <button
                    key={pos}
                    onClick={() => setPosFilter(pos)}
                    className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                      posFilter === pos
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                    }`}
                  >
                    {pos}
                    {count !== null && pos !== 'All' && (
                      <span className="opacity-60"> ({count})</span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Team + Availability + clear */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 flex-shrink-0">Team</span>
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                  className="text-xs bg-gray-800 border border-gray-600 rounded-lg px-2 py-1.5 text-white focus:outline-none focus:ring-1 focus:ring-green-500 cursor-pointer"
                >
                  <option value="All">All Teams</option>
                  {NFL_TEAM_KEYS.map((key) => (
                    <option key={key} value={key}>{key}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 flex-shrink-0">Availability</span>
                <div className="flex rounded-lg overflow-hidden border border-gray-600">
                  {(['all', 'available', 'rostered'] as AvailFilter[]).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setAvailFilter(opt)}
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        availFilter === opt
                          ? 'bg-green-600 text-white'
                          : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                      }`}
                    >
                      {opt === 'all' ? 'All' : opt === 'available' ? 'Available' : 'My Roster'}
                    </button>
                  ))}
                </div>
              </div>

              {(posFilter !== 'All' || teamFilter !== 'All' || availFilter !== 'all') && (
                <button
                  onClick={() => { setPosFilter('All'); setTeamFilter('All'); setAvailFilter('all') }}
                  className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors"
                >
                  <X size={12} /> Clear filters
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content area */}
        <div className="flex-1 px-4 sm:px-6 py-4">
          {/* States */}
          {!hasSearched && !loading && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
                <Search size={32} className="text-gray-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-300 mb-2">Search for any NFL player</h2>
              <p className="text-sm text-gray-500 max-w-sm">
                Type a player's name above to search the database. Results are fetched live from
                the StartOrBench Spring API.
              </p>
              <div className="flex flex-wrap gap-2 mt-4 justify-center">
                {['Patrick Mahomes', 'Justin Jefferson', 'Travis Kelce', 'Tyreek Hill'].map((n) => (
                  <button
                    key={n}
                    onClick={() => setQuery(n)}
                    className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg border border-gray-700 transition-colors"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-24 gap-3 text-gray-400">
              <Loader2 size={24} className="animate-spin" />
              <span className="text-sm">Searching players…</span>
            </div>
          )}

          {apiError && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
                <ServerOff size={32} className="text-red-400" />
              </div>
              <h2 className="text-lg font-semibold text-red-400 mb-2">API Unavailable</h2>
              <p className="text-sm text-gray-500 max-w-sm">
                Could not reach the StartOrBench API at{' '}
                <code className="text-gray-300 bg-gray-800 px-1 py-0.5 rounded text-xs">
                  localhost:8080
                </code>
                . Make sure the Spring Boot server is running.
              </p>
            </div>
          )}

          {hasSearched && !loading && !apiError && filteredPlayers.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
                <AlertCircle size={32} className="text-gray-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-300 mb-2">No players found</h2>
              <p className="text-sm text-gray-500">
                No results for "<span className="text-white">{query}</span>"
                {posFilter !== 'All' ? ` · ${posFilter}` : ''}
                {teamFilter !== 'All' ? ` · ${teamFilter}` : ''}
                {availFilter !== 'all' ? ` · ${availFilter === 'rostered' ? 'My Roster' : 'Available'}` : ''}.
                Try a different search or clear the filters.
              </p>
            </div>
          )}

          {/* Results table */}
          {!loading && !apiError && filteredPlayers.length > 0 && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-gray-400">
                  <span className="text-white font-semibold">{filteredPlayers.length}</span> result
                  {filteredPlayers.length !== 1 ? 's' : ''}
                  {posFilter !== 'All' ? ` · ${posFilter}` : ''}
                  {teamFilter !== 'All' ? ` · ${teamFilter}` : ''}
                  {availFilter !== 'all' ? ` · ${availFilter === 'rostered' ? 'My Roster' : 'Available'}` : ''}
                </p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-800 text-gray-400 text-xs uppercase tracking-wide">
                      <th className="px-4 py-3 text-left w-12">#</th>
                      <th className="px-4 py-3 text-left">
                        <SortButton col="fullName" sortKey={sortKey} dir={sortDir} onSort={handleSort}>
                          Player
                        </SortButton>
                      </th>
                      <th className="px-4 py-3 text-left">
                        <SortButton col="position" sortKey={sortKey} dir={sortDir} onSort={handleSort}>
                          Pos
                        </SortButton>
                      </th>
                      <th className="px-4 py-3 text-left">
                        <SortButton col="teamKey" sortKey={sortKey} dir={sortDir} onSort={handleSort}>
                          Team
                        </SortButton>
                      </th>
                      <th className="px-4 py-3 text-left hidden sm:table-cell">Status</th>
                      <th className="px-4 py-3 text-right hidden md:table-cell">
                        <SortButton col="experience" sortKey={sortKey} dir={sortDir} onSort={handleSort}>
                          Exp
                        </SortButton>
                      </th>
                      <th className="px-4 py-3 text-right hidden lg:table-cell">
                        <SortButton col="weight" sortKey={sortKey} dir={sortDir} onSort={handleSort}>
                          Wt
                        </SortButton>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {filteredPlayers.map((player, idx) => {
                      const isSelected = selectedPlayer?.playerId === player.playerId
                      return (
                        <tr
                          key={player.playerId}
                          onClick={() =>
                            setSelectedPlayer(isSelected ? null : player)
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-green-500/10 border-l-2 border-green-500'
                              : 'hover:bg-gray-800/50'
                          }`}
                        >
                          <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <PlayerHeadshot
                                src={player.headshotUrl}
                                alt={player.fullName}
                                size={40}
                              />
                              <div>
                                <p className="font-semibold text-white">{player.fullName}</p>
                                <p className="text-xs text-gray-500">#{player.number}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <PositionBadge position={player.position} />
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-xs font-semibold font-mono px-1.5 py-0.5 rounded" style={getTeamBadgeStyle(player.teamKey)}>
                              {player.teamKey}
                            </span>
                          </td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            <span
                              className={`text-xs font-medium px-2 py-0.5 rounded ${
                                player.active
                                  ? 'bg-green-500/20 text-green-400'
                                  : 'bg-gray-700 text-gray-400'
                              }`}
                            >
                              {player.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 hidden md:table-cell">
                            {player.experience === 0 ? (
                              <span className="text-xs text-yellow-400 font-semibold">Rookie</span>
                            ) : (
                              `${player.experience}yr`
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 hidden lg:table-cell">
                            {player.weight} lb
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-600 mt-3 text-center">
                Results capped at 50 · Powered by StartOrBench API · GET /players?name=
              </p>
            </>
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selectedPlayer && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-20 sm:hidden"
            onClick={() => setSelectedPlayer(null)}
          />
          <PlayerDetailPanel
            player={selectedPlayer}
            onClose={() => setSelectedPlayer(null)}
          />
        </>
      )}
    </div>
  )
}
