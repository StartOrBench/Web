import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import type { TradeTarget } from '@/components/PlayerCardModal'
import type { NflPlayer, NflPlayerSummary } from '@/lib/api'
import {
  getActivePlayersByPositionAll,
  getDefenses,
  getLeagueRosteredAssets,
  getSeasonFantasySummaries,
  searchPlayersByName,
} from '@/lib/api'
import { getTeamLogoUrl } from '@/data/dummy'
import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'
import TeamBadge from '@/components/ui/TeamBadge'
import InjuryBadge from '@/components/ui/InjuryBadge'
import LazyPlayerTrend from '@/components/ui/LazyPlayerTrend'
import PlayerCardModal from '@/components/PlayerCardModal'
import { useTeamRoster } from '@/hooks/useTeamRoster'
import { useLeagueRosterOwners } from '@/hooks/useLeagueRosterOwners'
import { useCurrentTeam } from '@/context/TeamContext'

export const Route = createFileRoute('/players')({
  component: PlayersPage,
})

type BrowseSortKey = 'fullName' | 'position' | 'teamKey' | 'avgFantasyPoints' | 'projectedPoints' | 'totalFantasyPoints' | 'previousWeekPoints'
type SearchSortKey = 'name' | 'position' | 'avgFantasyPoints' | 'projectedPoints'
type SortDir = 'asc' | 'desc'
type AvailFilter = 'all' | 'available' | 'rostered'

const POSITIONS = ['All', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF']
// Fetched from /players; DEF comes from /defenses instead.
const PLAYER_POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K']

const STATUS_STYLES: Record<string, string | undefined> = {
  Active: 'bg-green-500/20 text-green-400',
  'Injured Reserve': 'bg-red-500/20 text-red-400',
  'Practice Squad': 'bg-yellow-500/20 text-yellow-400',
}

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

// One browse row: a player from /players or a team defense from /defenses.
// `id` is the player id or def id, which is also what a roster row holds.
interface BrowseRow {
  id: string
  name: string
  position: string
  teamKey: string
  // Same columns as a search row; null when there's no line this season.
  avgFantasyPoints: number | null
  projectedPoints: number | null
  totalFantasyPoints: number | null
  previousWeekPoints: number | null
  headshotUrl: string
  /** Null for a defense, which has no player record (and no card to open). */
  player: NflPlayer | null
}

// ─── Main Players Page ────────────────────────────────────────────────────────

function PlayersPage() {
  const { currentTeam, currentTeamId } = useCurrentTeam()
  const { players: roster } = useTeamRoster(currentTeamId)
  const { ownerOf } = useLeagueRosterOwners(currentTeam?.leagueId ?? null)
  const [query, setQuery] = useState('')

  // Browse mode (no search query): every fantasy position, loaded once and
  // filtered here, so switching positions doesn't refetch.
  const [browseRows, setBrowseRows] = useState<Array<BrowseRow>>([])
  const [browseLoading, setBrowseLoading] = useState(true)

  // Everyone rostered in the current team's league; null until loaded, or if
  // it can't be.
  const [leagueRostered, setLeagueRostered] = useState<Set<string> | null>(null)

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
  const [browseSortKey, setBrowseSortKey] = useState<BrowseSortKey>('totalFantasyPoints')
  const [searchSortKey, setSearchSortKey] = useState<SearchSortKey>('name')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const debouncedQuery = useDebounce(query, 400)
  const inputRef = useRef<HTMLInputElement>(null)
  const isSearchMode = debouncedQuery.trim().length > 0

  // ── Browse mode: players, defenses and their season lines, once ─────────────
  useEffect(() => {
    let cancelled = false
    Promise.all([
      Promise.all(PLAYER_POSITIONS.map((pos) => getActivePlayersByPositionAll(pos))),
      getDefenses(),
      getSeasonFantasySummaries(),
    ]).then(([byPosition, defenses, summaries]) => {
      if (cancelled) return
      const byId = new Map(summaries.map((s) => [s.playerId ?? s.defId ?? '', s]))
      const line = (id: string) => {
        const s = byId.get(id)
        const num = (v: number | null | undefined) => (v == null ? null : Number(v))
        return {
          avgFantasyPoints: num(s?.avgFantasyPoints),
          projectedPoints: num(s?.projectedPoints),
          totalFantasyPoints: num(s?.totalFantasyPoints),
          previousWeekPoints: num(s?.previousWeekPoints),
        }
      }
      const players: Array<BrowseRow> = byPosition.flat().map((p) => ({
        id: p.playerId,
        name: p.fullName,
        position: p.position,
        teamKey: p.teamKey,
        ...line(p.playerId),
        headshotUrl: p.headshotUrl,
        player: p,
      }))
      const defs: Array<BrowseRow> = defenses.map((d) => ({
        id: d.defId,
        name: `${d.teamName} D/ST`,
        position: 'DEF',
        teamKey: d.teamAbbr,
        ...line(d.defId),
        headshotUrl: getTeamLogoUrl(d.teamAbbr),
        player: null,
      }))
      setBrowseRows([...players, ...defs])
      setBrowseLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  // ── League rosters: who's taken, for the Available filter ────────────────────
  const leagueId = currentTeam?.leagueId ?? null
  useEffect(() => {
    if (leagueId == null) {
      setLeagueRostered(null)
      return
    }
    let cancelled = false
    getLeagueRosteredAssets(leagueId).then((assets) => {
      if (cancelled) return
      const ids = assets?.map((a) => a.playerId ?? a.defId).filter((id): id is string => id != null)
      setLeagueRostered(ids ? new Set(ids) : null)
    })
    return () => { cancelled = true }
  }, [leagueId])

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
  // Text columns start A→Z; point columns start with the highest.
  const handleBrowseSort = useCallback((key: BrowseSortKey) => {
    const firstDir: SortDir = key === 'fullName' || key === 'position' || key === 'teamKey' ? 'asc' : 'desc'
    setSortDir((d) => (browseSortKey === key ? (d === 'asc' ? 'desc' : 'asc') : firstDir))
    setBrowseSortKey(key)
  }, [browseSortKey])

  const handleSearchSort = useCallback((key: SearchSortKey) => {
    setSortDir((d) => (searchSortKey === key ? (d === 'asc' ? 'desc' : 'asc') : 'asc'))
    setSearchSortKey(key)
  }, [searchSortKey])

  // Matched by id: a roster row holds the same player/def id the lists do.
  const myRosterIds = new Set(roster.map((p) => p.id))
  // Available means no team in the league has them. If the league's rosters
  // couldn't be loaded, fall back to "not on my team" rather than showing nothing.
  const takenIds = leagueRostered ?? myRosterIds
  const matchesAvailability = (id: string) => {
    if (availFilter === 'all') return true
    return availFilter === 'rostered' ? myRosterIds.has(id) : !takenIds.has(id)
  }

  // ── Filtered + sorted browse results ─────────────────────────────────────────
  const filteredBrowse = browseRows
    .filter((r) => posFilter === 'All' || r.position === posFilter)
    .filter((r) => teamFilter === 'All' || r.teamKey === teamFilter)
    .filter((r) => matchesAvailability(r.id))
    .sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      switch (browseSortKey) {
        case 'fullName':
          return mul * a.name.localeCompare(b.name)
        case 'position':
          return mul * a.position.localeCompare(b.position)
        case 'teamKey':
          return mul * a.teamKey.localeCompare(b.teamKey)
        // No line this season counts as the lowest score.
        default:
          return mul * ((a[browseSortKey] ?? -Infinity) - (b[browseSortKey] ?? -Infinity))
      }
    })

  // ── Filtered + sorted search results ─────────────────────────────────────────
  const filteredSearch = searchResults
    .filter((p) => posFilter === 'All' || p.position === posFilter)
    .filter((p) => matchesAvailability(p.id))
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

  // Who (if anyone else) rosters the selected player in the current league — drives the
  // Propose Trade action in the card modal. Null for a free agent, your own team, or an
  // imported league (trades are native-league only).
  const tradeTarget = useMemo<TradeTarget | null>(() => {
    if (!selected || !currentTeam || currentTeam.isImported) return null
    const owner = ownerOf(selected.playerId)
    if (!owner || owner.userTeamId === currentTeamId) return null
    return { teamId: owner.userTeamId, teamName: owner.teamName, ownerName: owner.ownerName }
  }, [selected, currentTeam, currentTeamId, ownerOf])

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
              data-tour="players-search"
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
                  : !isSearchMode && !browseLoading
                  ? browseRows.filter((r) => r.position === pos).length
                  : null
                if (isSearchMode && hasSearched && !searchLoading && pos !== 'All' && count === 0) return null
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

          {/* ── Loading spinner ── */}
          {isLoading && (
            <div className="flex items-center justify-center py-24 gap-3 text-gray-400">
              <Loader2 size={24} className="animate-spin" />
              <span className="text-sm">
                {isSearchMode ? 'Searching players…' : 'Loading players…'}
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
                <span className="text-xs text-gray-600">Regular season · PPR</span>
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
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-white">{player.name}</p>
                              <InjuryBadge status={player.injuryStatus} />
                            </div>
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
          {!isSearchMode && !browseLoading && filteredBrowse.length > 0 && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-gray-400">
                  <span className="text-white font-semibold">{filteredBrowse.length}</span>{' '}
                  {posFilter === 'All' ? 'player' : posFilter}
                  {filteredBrowse.length !== 1 ? 's' : ''}
                  {teamFilter !== 'All' ? ` · ${teamFilter}` : ''}
                  {availFilter === 'available' && leagueRostered == null && (
                    <span className="text-gray-500"> · League rosters unavailable, hiding only your team</span>
                  )}
                </p>
                <span className="text-xs text-gray-600">Regular season · PPR</span>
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
                      {/* Not sortable, for the same reason as in search. */}
                      <th className="px-4 py-3 text-left" title="Last six scored weeks, and the last three against the season average">
                        Trend
                      </th>
                      <th className="px-4 py-3 text-right">
                        <SortBtn col="avgFantasyPoints" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Avg Pts
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-right hidden sm:table-cell">
                        <SortBtn col="projectedPoints" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Proj
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-right hidden md:table-cell">
                        <SortBtn col="totalFantasyPoints" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Total Pts
                        </SortBtn>
                      </th>
                      <th className="px-4 py-3 text-right hidden lg:table-cell">
                        <SortBtn col="previousWeekPoints" activeKey={browseSortKey} dir={sortDir} onSort={handleBrowseSort}>
                          Last Wk
                        </SortBtn>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {filteredBrowse.map((row, idx) => {
                      const { player } = row
                      const isSelected = selected?.playerId === row.id
                      return (
                        <tr
                          key={row.id}
                          // A defense has no player record, so there's no card to open.
                          onClick={() =>
                            player &&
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
                          className={`${player ? 'cursor-pointer' : ''} transition-colors ${
                            isSelected
                              ? 'bg-green-500/10 border-l-2 border-green-500'
                              : 'hover:bg-gray-800/50'
                          }`}
                        >
                          <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <PlayerHeadshot
                                src={row.headshotUrl}
                                alt={row.name}
                                size={40}
                              />
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-white">{row.name}</p>
                                  <InjuryBadge status={player?.injuryStatus} />
                                </div>
                                {player && <p className="text-xs text-gray-500">#{player.number}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <PositionBadge position={row.position} />
                          </td>
                          <td className="px-4 py-3">
                            <TeamBadge teamKey={row.teamKey} />
                          </td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            {player ? (
                              <span
                                className={`text-xs font-medium px-2 py-0.5 rounded ${
                                  STATUS_STYLES[player.status] ?? 'bg-gray-700 text-gray-400'
                                }`}
                              >
                                {player.status}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {/* A defense has no weekly player series to draw. */}
                            {player ? (
                              <LazyPlayerTrend playerId={player.playerId} surfaceClassName="stroke-gray-950" />
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-green-400">
                            {row.avgFantasyPoints != null ? row.avgFantasyPoints.toFixed(1) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-300 hidden sm:table-cell">
                            {row.projectedPoints != null ? row.projectedPoints.toFixed(1) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 hidden md:table-cell">
                            {row.totalFantasyPoints != null ? row.totalFantasyPoints.toFixed(0) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-400 hidden lg:table-cell">
                            {row.previousWeekPoints != null ? row.previousWeekPoints.toFixed(1) : '—'}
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
          {!isSearchMode && !browseLoading && filteredBrowse.length === 0 && browseRows.length > 0 && (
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
          tradeTarget={tradeTarget}
        />
      )}
    </div>
  )
}
