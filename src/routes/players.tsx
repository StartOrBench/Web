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
  BarChart2,
} from 'lucide-react'

import {
  searchPlayersByName,
  getActivePlayersByPositionAll,
  type NflPlayer,
  type NflPlayerSummary,
} from '@/lib/api'
import { getTeamBadgeStyle, dummyMyTeam } from '@/data/dummy'
import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'

export const Route = createFileRoute('/players')({
  component: PlayersPage,
})

type BrowseSortKey = 'fullName' | 'position' | 'teamKey' | 'experience' | 'weight'
type SearchSortKey = 'name' | 'Position' | 'avgFantasyPoints' | 'projectedPoints'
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

// ─── Browse Mode: Full Player Detail Panel ────────────────────────────────────

function BrowseDetailPanel({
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

        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
          <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">API Data</p>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Player ID</span>
              <span className="text-gray-200 font-mono truncate ml-2">{player.playerId}</span>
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

// ─── Search Mode: Fantasy Stats Detail Panel ──────────────────────────────────

function SearchDetailPanel({
  player,
  onClose,
}: {
  player: NflPlayerSummary
  onClose: () => void
}) {
  const fmt = (v: number | null) => (v != null ? v.toFixed(1) : '—')

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-gray-900 border-l border-gray-700 shadow-2xl z-30 flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between p-4 border-b border-gray-700 sticky top-0 bg-gray-900">
        <h2 className="text-lg font-bold text-white">Player Stats</h2>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-20 h-20 rounded-xl border-2 border-gray-600 bg-gray-800 flex items-center justify-center">
            <span className="text-2xl font-black text-gray-500">
              {player.name.charAt(0)}
            </span>
          </div>
          <div>
            <h3 className="text-xl font-black text-white">{player.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <PositionBadge position={player.Position} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          {[
            { label: 'Avg Fantasy Pts', value: fmt(player.avgFantasyPoints) },
            { label: 'Projected Pts', value: fmt(player.projectedPoints) },
            { label: 'Total Season Pts', value: fmt(player.totalFantasyPoints) },
            { label: 'Last Week Pts', value: fmt(player.previousWeekPoints) },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-800 rounded-lg p-3 border border-gray-700">
              <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                <BarChart2 size={12} />
                <span className="text-xs">{label}</span>
              </div>
              <p className="text-sm font-semibold text-white">{value}</p>
            </div>
          ))}
        </div>

        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
          <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">API Data</p>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Player ID</span>
              <span className="text-gray-200 font-mono truncate ml-2">{player.id}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Players Page ────────────────────────────────────────────────────────

function PlayersPage() {
  const [query, setQuery] = useState('')

  // Browse mode (position selected, no search query)
  const [browseResults, setBrowseResults] = useState<NflPlayer[]>([])
  const [browseLoading, setBrowseLoading] = useState(false)

  // Search mode (name query typed)
  const [searchResults, setSearchResults] = useState<NflPlayerSummary[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  // Selection state (one per mode)
  const [selectedBrowse, setSelectedBrowse] = useState<NflPlayer | null>(null)
  const [selectedSearch, setSelectedSearch] = useState<NflPlayerSummary | null>(null)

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
    setSelectedBrowse(null)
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
    setSelectedSearch(null)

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

  const rosteredNames = new Set(dummyMyTeam.map((p) => p.name))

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
      if (browseSortKey === 'fullName') return mul * a.fullName.localeCompare(b.fullName)
      if (browseSortKey === 'position') return mul * a.position.localeCompare(b.position)
      if (browseSortKey === 'teamKey') return mul * a.teamKey.localeCompare(b.teamKey)
      if (browseSortKey === 'experience') return mul * (a.experience - b.experience)
      if (browseSortKey === 'weight') return mul * (a.weight - b.weight)
      return 0
    })

  // ── Filtered + sorted search results ─────────────────────────────────────────
  const filteredSearch = searchResults
    .filter((p) => posFilter === 'All' || p.Position === posFilter)
    .filter((p) => {
      if (availFilter === 'all') return true
      const isRostered = rosteredNames.has(p.name)
      return availFilter === 'rostered' ? isRostered : !isRostered
    })
    .sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      if (searchSortKey === 'name') return mul * a.name.localeCompare(b.name)
      if (searchSortKey === 'Position') return mul * a.Position.localeCompare(b.Position)
      if (searchSortKey === 'avgFantasyPoints')
        return mul * ((a.avgFantasyPoints ?? 0) - (b.avgFantasyPoints ?? 0))
      if (searchSortKey === 'projectedPoints')
        return mul * ((a.projectedPoints ?? 0) - (b.projectedPoints ?? 0))
      return 0
    })

  // ── Sort button component ─────────────────────────────────────────────────────
  function SortBtn<K extends string>({
    col,
    activeKey,
    dir,
    onSort,
    children,
  }: {
    col: K
    activeKey: K
    dir: SortDir
    onSort: (k: K) => void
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

  const hasDetailPanel = selectedBrowse !== null || selectedSearch !== null
  const isLoading = isSearchMode ? searchLoading : browseLoading

  return (
    <div className="min-h-screen bg-gray-950">
      <div className={`flex flex-col h-full ${hasDetailPanel ? 'pr-0 sm:pr-96' : ''} transition-all`}>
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
                  ? pos === 'All' ? searchResults.length : searchResults.filter((p) => p.Position === pos).length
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
                        <SortBtn col="Position" activeKey={searchSortKey} dir={sortDir} onSort={handleSearchSort}>
                          Pos
                        </SortBtn>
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
                      const isSelected = selectedSearch?.id === player.id
                      return (
                        <tr
                          key={player.id}
                          onClick={() => setSelectedSearch(isSelected ? null : player)}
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
                            <PositionBadge position={player.Position} />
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
                      const isSelected = selectedBrowse?.playerId === player.playerId
                      return (
                        <tr
                          key={player.playerId}
                          onClick={() => setSelectedBrowse(isSelected ? null : player)}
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

      {/* Detail panels */}
      {selectedBrowse && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-20 sm:hidden"
            onClick={() => setSelectedBrowse(null)}
          />
          <BrowseDetailPanel
            player={selectedBrowse}
            onClose={() => setSelectedBrowse(null)}
          />
        </>
      )}

      {selectedSearch && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-20 sm:hidden"
            onClick={() => setSelectedSearch(null)}
          />
          <SearchDetailPanel
            player={selectedSearch}
            onClose={() => setSelectedSearch(null)}
          />
        </>
      )}
    </div>
  )
}
