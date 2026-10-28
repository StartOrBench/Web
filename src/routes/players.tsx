import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Filter,
  Loader2,
  Search,
  ServerOff,
  X,
} from 'lucide-react'

import type { PlayerCardSeed } from '@/hooks/usePlayerCard'
import type { NflPlayer, NflPlayerSummary } from '@/lib/api'
import {
  getActivePlayersByPositionAll,
  searchPlayersByName,
} from '@/lib/api'
import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'
import TeamBadge from '@/components/ui/TeamBadge'
import LazyPlayerTrend from '@/components/ui/LazyPlayerTrend'
import PlayerCardModal from '@/components/PlayerCardModal'
import { useTeamRoster } from '@/hooks/useTeamRoster'
import { useCurrentTeam } from '@/context/TeamContext'

export const Route = createFileRoute('/players')({
  component: PlayersPage,
})

type BrowseSortKey = 'fullName' | 'position' | 'teamKey' | 'experience' | 'weight'
type SearchSortKey = 'name' | 'position' | 'avgFantasyPoints' | 'projectedPoints'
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

// ─── Selection ────────────────────────────────────────────────────────────────

// Both modes open the same card, and each carries a different slice of what it
// needs: browse rows hold the full player record, search rows only the summary.
// The id is what the card fetches on; the rest just seeds it so the first paint
// isn't blank.
interface Selection {
  playerId: string
  seed: PlayerCardSeed
}

// ─── Main Players Page ────────────────────────────────────────────────────────

function PlayersPage() {
  const { currentTeamId } = useCurrentTeam()
  const { players: roster } = useTeamRoster(currentTeamId)
  const [query, setQuery] = useState('')

  // Browse mode (position selected, no search query)
  const [browseResults, setBrowseResults] = useState<Array<NflPlayer>>([])
  const [browseLoading, setBrowseLoading] = useState(false)

  // Search mode (name query typed)
  const [searchResults, setSearchResults] = useState<Array<NflPlayerSummary>>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  // The clicked player, in either mode — one piece of state because one card
  // renders both.
  const [selected, setSelected] = useState<Selection | null>(null)

  // Filters
  const [posFilter, setPosFilter] = useState('All')
  const [teamFilter, setTeamFilter] = useState('All')
  const [availFilter, setAvailFilter] = useState<AvailFilter>('all')

  // Sort (browse uses BrowseSortKey, search uses SearchSortKey)
  const [browseSortKey, setBrowseSortKey] = useState<BrowseSortKey>('fullName')
  const [searchSortKey, setSearchSortKey] = useState<SearchSortKey>('name')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const debouncedQuery = useDebounce(query, 400)
  const inputRef = useRef<HTMLInputElement>(null)
  const isSearchMode = debouncedQuery.trim().length > 0

  // ── Browse mode: load when position changes (and not searching) ──────────────
  useEffect(() => {
    if (isSearchMode || posFilter === 'All') {
      setBrowseResults([])
      return
    }
    let cancelled = false
    setBrowseLoading(true)
    setSelected(null)
    getActivePlayersByPositionAll(posFilter).then((results) => {
      if (!cancelled) {
        setBrowseResults(results)
        setBrowseLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [posFilter, isSearchMode])

  // ── Search mode: fetch when query changes ─────────────────────────────────────
  useEffect(() => {
    const trimmed = debouncedQuery.trim()
    if (!trimmed) {
      setSearchResults([])
      setHasSearched(false)
      setSearchError(false)
      return
    }
    let cancelled = false
    setSearchLoading(true)
    setSearchError(false)
    setSelected(null)

    searchPlayersByName(trimmed)
      .then((results) => {
        if (!cancelled) {
          setSearchResults(results)
          setHasSearched(true)
          setSearchLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSearchError(true)
          setSearchLoading(false)
          setHasSearched(true)
        }
      })

    return () => { cancelled = true }
  }, [debouncedQuery])

  // ── Sort handlers ─────────────────────────────────────────────────────────────
  const handleBrowseSort = useCallback((key: BrowseSortKey) => {
    setSortDir((d) => (browseSortKey === key ? (d === 'asc' ? 'desc' : 'asc') : 'asc'))
    setBrowseSortKey(key)
  }, [browseSortKey])

  const handleSearchSort = useCallback((key: SearchSortKey) => {
    setSortDir((d) => (searchSortKey === key ? (d === 'asc' ? 'desc' : 'asc') : 'asc'))
    setSearchSortKey(key)
  }, [searchSortKey])

  const rosteredNames = new Set(roster.map((p) => p.name))

  // ── Filtered + sorted browse results ─────────────────────────────────────────
  const filteredBrowse = browseResults
    .filter((p) => teamFilter === 'All' || p.teamKey === teamFilter)
    .filter((p) => {
      if (availFilter === 'all') return true
      const isRostered = rosteredNames.has(p.fullName)
      return availFilter === 'rostered' ? isRostered : !isRostered
    })
    .sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      switch (browseSortKey) {
        case 'fullName':
          return mul * a.fullName.localeCompare(b.fullName)
        case 'position':
          return mul * a.position.localeCompare(b.position)
        case 'teamKey':
          return mul * a.teamKey.localeCompare(b.teamKey)
        case 'experience':
          return mul * (a.experience - b.experience)
        case 'weight':
          return mul * (a.weight - b.weight)
      }
    })

  // ── Filtered + sorted search results ─────────────────────────────────────────
  const filteredSearch = searchResults
    .filter((p) => posFilter === 'All' || p.position === posFilter)
    .filter((p) => {
      if (availFilter === 'all') return true
      const isRostered = rosteredNames.has(p.name)
      return availFilter === 'rostered' ? isRostered : !isRostered
    })
    .sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      switch (searchSortKey) {
        case 'name':
          return mul * a.name.localeCompare(b.name)
        case 'position':
          return mul * a.position.localeCompare(b.position)
        case 'avgFantasyPoints':
          return mul * ((a.avgFantasyPoints ?? 0) - (b.avgFantasyPoints ?? 0))
        case 'projectedPoints':
          return mul * ((a.projectedPoints ?? 0) - (b.projectedPoints ?? 0))
      }
    })

  // ── Sort button component ─────────────────────────────────────────────────────
  function SortBtn<TKey extends string>({
    col,
    activeKey,
    dir,
    onSort,
    children,
  }: {
    col: TKey
    activeKey: TKey
    dir: SortDir
    onSort: (k: TKey) => void
    children: React.ReactNode
  }) {
    const isActive = col === activeKey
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

  const isLoading = isSearchMode ? searchLoading : browseLoading

  return (
    <div className="min-h-screen bg-gray-950">
      {/* The card opens as an overlay, so the table keeps its full width. */}
      <div className="flex flex-col h-full">
        {/* Page header */}
        <div className="bg-gray-900 border-b border-gray-700 px-4 sm:px-6 py-4">
          <h1 className="text-2xl font-black text-white mb-1">Players</h1>
          <p className="text-sm text-gray-400">
            Search by name for fantasy stats · or select a position to browse full player profiles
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

          {/* Filter bar */}
          <div className="mt-3 space-y-2">
            {/* Position pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 items-center">
              <Filter size={13} className="text-gray-500 flex-shrink-0" />
              {POSITIONS.map((pos) => {
                const count = isSearchMode && hasSearched && !searchLoading
                  ? pos === 'All' ? searchResults.length : searchResults.filter((p) => p.position === pos).length
                  : !isSearchMode && !browseLoading && pos !== 'All' && posFilter === pos
                  ? browseResults.length
                  : null
                if (isSearchMode && hasSearched && !searchLoading && pos !== 'All' && count === 0) return null
                return (
                  <button
                    key={pos}
                    onClick={() => {
                      setPosFilter(pos)
                      setSortDir('asc')
                    }}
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

            {/* Team + Availability + clear — team filter only relevant in browse mode */}
            <div className="flex items-center gap-3 flex-wrap">
              {!isSearchMode && (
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
              )}

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 flex-shrink-0">Availability</span>
                <div className="flex rounded-lg overflow-hidden border border-gray-600">
                  {(['all', 'available', 'rostered'] as Array<AvailFilter>).map((opt) => (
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
                  onClick={() => {
                    setPosFilter('All')
                    setTeamFilter('All')
                    setAvailFilter('all')
                  }}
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

          {/* ── Idle state ── */}
          {!isSearchMode && posFilter === 'All' && !browseLoading && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
                <Search size={32} className="text-gray-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-300 mb-2">Find NFL players</h2>
              <p className="text-sm text-gray-500 max-w-sm mb-4">
                Type a name to search by fantasy stats, or pick a position above to browse full player profiles.
              </p>
              <div className="flex flex-wrap gap-2 mt-2 justify-center">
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
              <div className="flex flex-wrap gap-2 mt-3 justify-center">
                {['QB', 'RB', 'WR', 'TE', 'K'].map((pos) => (
                  <button
                    key={pos}
                    onClick={() => setPosFilter(pos)}
                    className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-green-400 text-sm rounded-lg border border-gray-700 transition-colors font-semibold"
                  >
                    Browse {pos}s
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Loading spinner ── */}
          {isLoading && (
            <div className="flex items-center justify-center py-24 gap-3 text-gray-400">
              <Loader2 size={24} className="animate-spin" />
              <span className="text-sm">
                {isSearchMode ? 'Searching players…' : `Loading ${posFilter}s…`}
              </span>
            </div>
          )}

          {/* ── API error ── */}
          {searchError && (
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

          {/* ── Search mode: no results ── */}
          {isSearchMode && hasSearched && !searchLoading && !searchError && filteredSearch.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
                <AlertCircle size={32} className="text-gray-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-300 mb-2">No players found</h2>
              <p className="text-sm text-gray-500">
                No results for "<span className="text-white">{query}</span>"
                {posFilter !== 'All' ? ` · ${posFilter}` : ''}
                {availFilter !== 'all' ? ` · ${availFilter === 'rostered' ? 'My Roster' : 'Available'}` : ''}.
              </p>
            </div>
          )}

          {/* ── Search mode: results table (fantasy stats) ── */}
          {isSearchMode && !searchLoading && !searchError && filteredSearch.length > 0 && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-gray-400">
                  <span className="text-white font-semibold">{filteredSearch.length}</span> result
                  {filteredSearch.length !== 1 ? 's' : ''}
                  {posFilter !== 'All' ? ` · ${posFilter}` : ''}
                </p>
                <span className="text-xs text-gray-600">Fantasy stats · 2024 season</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-800 text-gray-400 text-xs uppercase tracking-wide">
                      <th className="px-4 py-3 text-left w-12">#</th>
                      <th className="px-4 py-3 text-left">
                        <SortBtn col="name" activeKey={searchSortKey} dir={sortDir} onSort={handleSearchSort}>
                          Player
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-left">
                        <SortBtn col="position" activeKey={searchSortKey} dir={sortDir} onSort={handleSearchSort}>
                          Pos
                        </SortBtn>
                      </th>
                      {/* Not sortable: the series load as rows scroll into view,
                          so a sort on trend would reorder against half-loaded data. */}
                      <th className="px-4 py-3 text-left" title="Last six scored weeks, and the last three against the season average">
                        Trend
                      </th>
                      <th className="px-4 py-3 text-right">
                        <SortBtn col="avgFantasyPoints" activeKey={searchSortKey} dir={sortDir} onSort={handleSearchSort}>
                          Avg Pts
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-right hidden sm:table-cell">
                        <SortBtn col="projectedPoints" activeKey={searchSortKey} dir={sortDir} onSort={handleSearchSort}>
                          Proj
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-right hidden md:table-cell">Total Pts</th>
                      <th className="px-4 py-3 text-right hidden lg:table-cell">Last Wk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {filteredSearch.map((player, idx) => {
                      const isSelected = selected?.playerId === player.id
                      return (
                        <tr
                          key={player.id}
                          onClick={() =>
                            setSelected({
                              playerId: player.id,
                              seed: { name: player.name, position: player.position },
                            })
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-green-500/10 border-l-2 border-green-500'
                              : 'hover:bg-gray-800/50'
                          }`}
                        >
                          <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-white">{player.name}</p>
                          </td>
                          <td className="px-4 py-3">
                            <PositionBadge position={player.position} />
                          </td>
                          <td className="px-4 py-3">
                            <LazyPlayerTrend playerId={player.id} surfaceClassName="stroke-gray-950" />
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-green-400">
                            {player.avgFantasyPoints != null ? player.avgFantasyPoints.toFixed(1) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-300 hidden sm:table-cell">
                            {player.projectedPoints != null ? player.projectedPoints.toFixed(1) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 hidden md:table-cell">
                            {player.totalFantasyPoints != null ? player.totalFantasyPoints.toFixed(0) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 hidden lg:table-cell">
                            {player.previousWeekPoints != null ? player.previousWeekPoints.toFixed(1) : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-600 mt-3 text-center">
                Results capped at 50 · GET /players?name=
              </p>
            </>
          )}

          {/* ── Browse mode: results table (full player data) ── */}
          {!isSearchMode && posFilter !== 'All' && !browseLoading && filteredBrowse.length > 0 && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-gray-400">
                  <span className="text-white font-semibold">{filteredBrowse.length}</span> active {posFilter}
                  {filteredBrowse.length !== 1 ? 's' : ''}
                  {teamFilter !== 'All' ? ` · ${teamFilter}` : ''}
                </p>
                <span className="text-xs text-gray-600">GET /players/getAllActive/{posFilter}/all</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-800 text-gray-400 text-xs uppercase tracking-wide">
                      <th className="px-4 py-3 text-left w-12">#</th>
                      <th className="px-4 py-3 text-left">
                        <SortBtn col="fullName" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Player
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-left">
                        <SortBtn col="position" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Pos
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-left">
                        <SortBtn col="teamKey" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Team
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-left hidden sm:table-cell">Status</th>
                      <th className="px-4 py-3 text-right hidden md:table-cell">
                        <SortBtn col="experience" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Exp
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-right hidden lg:table-cell">
                        <SortBtn col="weight" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Wt
                        </SortBtn>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {filteredBrowse.map((player, idx) => {
                      const isSelected = selected?.playerId === player.playerId
                      return (
                        <tr
                          key={player.playerId}
                          onClick={() =>
                            setSelected({
                              playerId: player.playerId,
                              seed: {
                                name: player.fullName,
                                position: player.position,
                                teamKey: player.teamKey,
                                number: player.number,
                                headshotUrl: player.headshotUrl,
                              },
                            })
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
                            <TeamBadge teamKey={player.teamKey} />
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
            </>
          )}

          {/* ── Browse mode: empty after filter ── */}
          {!isSearchMode && posFilter !== 'All' && !browseLoading && filteredBrowse.length === 0 && browseResults.length > 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <AlertCircle size={32} className="text-gray-600 mb-3" />
              <p className="text-sm text-gray-500">No players match the current filters.</p>
            </div>
          )}
        </div>
      </div>

      {/* Player card */}
      {selected && (
        <PlayerCardModal
          playerId={selected.playerId}
          seed={selected.seed}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}
