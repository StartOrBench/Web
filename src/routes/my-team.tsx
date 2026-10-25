import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  GripVertical,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react'

import type { PlayerTrend } from '@/hooks/usePlayerTrend'
import type { MyTeamPlayer } from '@/data/dummy'
import type { LineupDraft } from '@/lib/lineupDraft'
import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'
import PlayerTrendMini from '@/components/ui/PlayerTrendMini'
import PlayerCardModal from '@/components/PlayerCardModal'
import TeamSwitcher from '@/components/TeamSwitcher'
import { getTeamBadgeStyle } from '@/data/dummy'
import { useTeamRoster } from '@/hooks/useTeamRoster'
import { RECENT_WEEKS, usePlayerTrends } from '@/hooks/usePlayerTrend'
import { useAuth } from '@/context/AuthContext'
import { useCurrentTeam } from '@/context/TeamContext'
import { saveFantasyLineup } from '@/lib/api'
import {
  clearLineupDraft,
  readLineupDraft,
  writeLineupDraft,
} from '@/lib/lineupDraft'

export const Route = createFileRoute('/my-team')({
  component: MyTeamPage,
})

// ─── Slot definitions ─────────────────────────────────────────────────────────

const STARTER_SLOTS = ['QB', 'RB1', 'RB2', 'WR1', 'WR2', 'TE', 'FLEX', 'K', 'DEF']
const BENCH_SLOTS = ['BN', 'BN', 'BN', 'BN']
const IR_SLOTS = ['IR']

const slotToPositions: Record<string, Array<string>> = {
  QB: ['QB'],
  RB1: ['RB'],
  RB2: ['RB'],
  WR1: ['WR'],
  WR2: ['WR'],
  TE: ['TE'],
  FLEX: ['RB', 'WR', 'TE'],
  K: ['K'],
  DEF: ['DEF'],
  BN: ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'OL', 'DL', 'LB', 'DB'],
  IR: ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'OL', 'DL', 'LB', 'DB'],
}

function canFit(playerPosition: string, slot: string): boolean {
  const allowed = slotToPositions[slot] ?? []
  return allowed.includes(playerPosition)
}

// ─── Status indicators ────────────────────────────────────────────────────────

const statusConfig = {
  active: { icon: CheckCircle2, color: 'text-green-400', label: 'Active' },
  questionable: { icon: AlertCircle, color: 'text-yellow-400', label: 'Questionable' },
  out: { icon: XCircle, color: 'text-red-400', label: 'Out' },
  bye: { icon: XCircle, color: 'text-gray-500', label: 'Bye Week' },
}

// ─── Player Card ──────────────────────────────────────────────────────────────

interface PlayerCardProps {
  player: MyTeamPlayer
  /** Weekly scoring for the sparkline; null for a defense or a player with none. */
  trend: PlayerTrend | null
  trendLoading: boolean
  isDragging: boolean
  isDragOver: boolean
  onDragStart: (e: React.DragEvent, playerId: string) => void
  onDragEnd: () => void
  onClick: (player: MyTeamPlayer) => void
}

function PlayerCard({
  player,
  trend,
  trendLoading,
  isDragging,
  isDragOver,
  onDragStart,
  onDragEnd,
  onClick,
}: PlayerCardProps) {
  const { icon: StatusIcon, color, label } = statusConfig[player.status]

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, player.id)}
      onDragEnd={onDragEnd}
      onClick={() => onClick(player)}
      className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-grab active:cursor-grabbing select-none
        ${isDragging ? 'opacity-40 border-dashed border-gray-500 bg-gray-800/50' : ''}
        ${isDragOver ? 'ring-2 ring-green-400 border-green-500/50' : 'border-gray-700 bg-gray-800 hover:bg-gray-750 hover:border-gray-600'}
      `}
    >
      <GripVertical size={14} className="text-gray-600 flex-shrink-0" />
      <PlayerHeadshot src={player.headshotUrl} alt={player.name} size={44} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white truncate">{player.name}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <PositionBadge position={player.position} />
          <span className="text-xs font-semibold px-1.5 py-0.5 rounded" style={getTeamBadgeStyle(player.teamKey)}>
                {player.teamKey}
              </span>
        </div>
      </div>
      <PlayerTrendMini trend={trend} loading={trendLoading} />
      <div className="flex flex-col items-end gap-1 flex-shrink-0">
        <div className="flex items-center gap-1">
          <StatusIcon size={12} className={color} />
          <span className={`text-xs ${color} hidden sm:block`}>{label}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-sm font-bold text-white">{player.projectedPoints.toFixed(1)}</span>
          <span className="text-xs text-gray-500">proj</span>
        </div>
      </div>
    </div>
  )
}

// ─── Roster Slot ─────────────────────────────────────────────────────────────

interface RosterSlotProps {
  slotLabel: string
  slotKey: string
  player: MyTeamPlayer | undefined
  trends: Map<string, PlayerTrend>
  trendsLoading: boolean
  draggingId: string | null
  dragOverSlot: string | null
  onDragStart: (e: React.DragEvent, playerId: string) => void
  onDragEnd: () => void
  onDragOver: (e: React.DragEvent, slotKey: string) => void
  onDragLeave: () => void
  onDrop: (e: React.DragEvent, slotKey: string) => void
  onClick: (player: MyTeamPlayer) => void
}

function RosterSlot({
  slotLabel,
  slotKey,
  player,
  trends,
  trendsLoading,
  draggingId,
  dragOverSlot,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onClick,
}: RosterSlotProps) {
  const isOver = dragOverSlot === slotKey
  const isDraggingThis = player?.id === draggingId

  return (
    <div
      onDragOver={(e) => onDragOver(e, slotKey)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, slotKey)}
      className={`flex items-stretch gap-2 rounded-xl transition-all min-h-[72px]
        ${isOver ? 'bg-green-500/5' : ''}
      `}
    >
      {/* Slot label */}
      <div
        className={`flex-shrink-0 w-12 flex items-center justify-center rounded-lg text-xs font-bold
          ${isOver ? 'bg-green-500/20 text-green-400' : 'bg-gray-700/60 text-gray-500'}
        `}
      >
        {slotLabel}
      </div>

      {/* Player or empty */}
      <div className="flex-1">
        {player ? (
          <PlayerCard
            player={player}
            trend={trends.get(player.id) ?? null}
            trendLoading={trendsLoading}
            isDragging={isDraggingThis}
            isDragOver={isOver && !isDraggingThis}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onClick={onClick}
          />
        ) : (
          <div
            className={`flex items-center justify-center h-full rounded-xl border-2 border-dashed text-xs text-gray-600 transition-colors
              ${isOver ? 'border-green-500/60 text-green-500 bg-green-500/5' : 'border-gray-700'}
            `}
          >
            {isOver ? 'Drop here' : 'Empty'}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── My Team Page ─────────────────────────────────────────────────────────────

// Slot-assignment heuristic: pick the best matching starter slot for a player
const STARTER_SLOT_ORDER: Array<{ slot: string; positions: Array<string> }> = [
  { slot: 'QB',   positions: ['QB'] },
  { slot: 'RB1',  positions: ['RB'] },
  { slot: 'RB2',  positions: ['RB'] },
  { slot: 'WR1',  positions: ['WR'] },
  { slot: 'WR2',  positions: ['WR'] },
  { slot: 'TE',   positions: ['TE'] },
  { slot: 'FLEX', positions: ['RB', 'WR', 'TE'] },
  { slot: 'K',    positions: ['K'] },
  { slot: 'DEF',  positions: ['DEF'] },
]

/**
 * Picks an exact display slot (RB1 vs RB2, etc.) for each player, but — unlike
 * a from-scratch lineup optimizer — who actually starts is decided by the
 * server's `isStarter` flag, not by this function. The backend has no concept
 * of "RB1" vs "RB2", only a boolean per roster row, so a label still has to be
 * invented for display; it just can't be allowed to change who the user
 * actually has starting; that's exactly the value `saveLineup` would read back
 * off `roster` and write to the backend, so disagreeing with the server here
 * would mean clicking Save silently changes the real lineup.
 */
function assignSlots(players: Array<MyTeamPlayer>): Array<MyTeamPlayer> {
  const usedSlots = new Set<string>()
  const starters: Array<MyTeamPlayer> = []
  const bench: Array<MyTeamPlayer> = []

  for (const player of players.filter((p) => p.isStarter)) {
    let assigned = false
    for (const { slot, positions } of STARTER_SLOT_ORDER) {
      if (!usedSlots.has(slot) && positions.includes(player.position)) {
        usedSlots.add(slot)
        starters.push({ ...player, slot })
        assigned = true
        break
      }
    }
    // A real starter who doesn't fit any open slot (stale data from a roster
    // config change, say) is the one case this function does override — into
    // a safe, visible bench spot rather than an exact slot it can't back up.
    if (!assigned) bench.push({ ...player, slot: 'BN', isStarter: false })
  }

  for (const player of players.filter((p) => !p.isStarter)) {
    bench.push({ ...player, slot: 'BN' })
  }

  return [...starters, ...bench]
}

// Which positions can fill each starter slot, in fill order. The exact-position
// slots (QB, RB1/RB2, WR1/WR2, TE, K, DEF) are listed before FLEX on purpose:
// they have no flexibility, so they must claim their best-available player
// first — FLEX then gets the single best player left over from RB/WR/TE. That
// ordering is what makes the greedy pick below optimal, not just a heuristic.
const OPTIMIZE_SLOT_ORDER: Array<{ slot: string; positions: Array<string> }> = [
  { slot: 'QB', positions: ['QB'] },
  { slot: 'RB1', positions: ['RB'] },
  { slot: 'RB2', positions: ['RB'] },
  { slot: 'WR1', positions: ['WR'] },
  { slot: 'WR2', positions: ['WR'] },
  { slot: 'TE', positions: ['TE'] },
  { slot: 'K', positions: ['K'] },
  { slot: 'DEF', positions: ['DEF'] },
  { slot: 'FLEX', positions: ['RB', 'WR', 'TE'] },
]

/**
 * Reassigns `players` (any players available to start — i.e. not already on
 * IR) to starter slots so total projected points is maximized, benching
 * everyone else. Players are consumed highest-projected-first within each
 * slot's eligible positions, which is optimal for this slot layout (see
 * `OPTIMIZE_SLOT_ORDER`): fixed-position slots take their best player before
 * FLEX gets a chance at it, so FLEX only ever sees genuine leftovers.
 */
function optimizeLineup(players: Array<MyTeamPlayer>): Array<MyTeamPlayer> {
  const remaining = [...players].sort((a, b) => b.projectedPoints - a.projectedPoints)
  const starters: Array<MyTeamPlayer> = []

  for (const { slot, positions } of OPTIMIZE_SLOT_ORDER) {
    const idx = remaining.findIndex((p) => positions.includes(p.position))
    if (idx === -1) continue
    const [player] = remaining.splice(idx, 1)
    starters.push({ ...player, slot, isStarter: true })
  }

  const bench = remaining.map((p) => ({ ...p, slot: 'BN', isStarter: false }))
  return [...starters, ...bench]
}

// ─── Lineup saving ────────────────────────────────────────────────────────────
// A user's roster can span more than one fantasy team (`rosterId`), but the
// save endpoint is per-team (`PUT /fantasy/rosters/{teamId}/lineup`, taking that
// team's full starter set). So saving groups the current starters by team and
// only PUTs the teams whose starter set actually changed from what was loaded —
// one request per edited team, not one per drag or one for every team the user
// owns.

interface TeamLineup {
  playerIds: Array<string>
  defIds: Array<string>
}

function startersByTeam(players: Array<MyTeamPlayer>): Map<string, TeamLineup> {
  const byTeam = new Map<string, TeamLineup>()
  for (const p of players) {
    if (!p.isStarter) continue
    const lineup = byTeam.get(p.rosterId) ?? { playerIds: [], defIds: [] }
    if (p.position === 'DEF') lineup.defIds.push(p.id)
    else lineup.playerIds.push(p.id)
    byTeam.set(p.rosterId, lineup)
  }
  return byTeam
}

function sameLineup(a: TeamLineup | undefined, b: TeamLineup | undefined): boolean {
  const aPlayers = [...(a?.playerIds ?? [])].sort()
  const bPlayers = [...(b?.playerIds ?? [])].sort()
  const aDefs = [...(a?.defIds ?? [])].sort()
  const bDefs = [...(b?.defIds ?? [])].sort()
  return (
    aPlayers.length === bPlayers.length &&
    aDefs.length === bDefs.length &&
    aPlayers.every((id, i) => id === bPlayers[i]) &&
    aDefs.every((id, i) => id === bDefs[i])
  )
}

/**
 * Re-applies a saved draft's `slot`/`isStarter` onto a freshly loaded roster.
 * A non-bench/IR slot can only be held by one player, so if the roster
 * changed underneath the draft (a trade, a drop) and two players now claim
 * the same starter slot, the later one benches instead of silently
 * disappearing from `slotToPlayer`.
 */
function applyLineupDraft(base: Array<MyTeamPlayer>, draft: LineupDraft): Array<MyTeamPlayer> {
  const claimedSlots = new Set<string>()
  return base.map((p) => {
    const entry = draft[p.id]
    if (!entry) return p

    const isUniqueSlot = entry.slot !== 'BN' && entry.slot !== 'IR'
    if (isUniqueSlot) {
      if (claimedSlots.has(entry.slot)) return { ...p, slot: 'BN', isStarter: false }
      claimedSlots.add(entry.slot)
    }
    return { ...p, slot: entry.slot, isStarter: entry.isStarter }
  })
}

function MyTeamPage() {
  const { user } = useAuth()
  const { teams, loading: teamsLoading, currentTeam, currentTeamId } = useCurrentTeam()
  const { players, loading: rosterLoading, refetch } = useTeamRoster(currentTeamId)
  const [roster, setRoster] = useState<Array<MyTeamPlayer>>([])
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<MyTeamPlayer | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const dragPayload = useRef<string | null>(null)

  // `players` is the lineup as last loaded from (or saved to) the server for
  // the currently selected team; the save button only sends it if the
  // starter set differs from that baseline. An imported team is never
  // savable — its league's daily sync overwrites `fantasy_rosters` wholesale,
  // so a save here would just be clobbered (and the backend 409s it anyway).
  const savedByTeam = useMemo(() => startersByTeam(players), [players])
  const currentByTeam = useMemo(() => startersByTeam(roster), [roster])
  const changedTeamIds = useMemo(() => {
    const teamIds = new Set([...savedByTeam.keys(), ...currentByTeam.keys()])
    return [...teamIds].filter((id) => !sameLineup(savedByTeam.get(id), currentByTeam.get(id)))
  }, [savedByTeam, currentByTeam])
  const isImported = currentTeam?.isImported ?? false
  const lockedChangedTeamIds = isImported ? changedTeamIds : []
  const savableChangedTeamIds = isImported ? [] : changedTeamIds
  const isDirty = savableChangedTeamIds.length > 0
  const canSave = isDirty && !teamsLoading

  // One request per rostered player, shared with the card each row opens. A team
  // defense is skipped: it has no row in `nfl_players`, so there is no weekly
  // series to ask for.
  const trendIds = useMemo(
    () => roster.filter((p) => p.position !== 'DEF').map((p) => p.id),
    [roster],
  )
  const { trends, loading: trendsLoading } = usePlayerTrends(trendIds)

  // The hook hands back an unslotted roster; slotting it is this page's job.
  // Copied into local state because drag-and-drop mutates the lineup, and a
  // refetch (sign-in, sign-out, team switch) should reset it to the server's
  // version — but first check for a draft of unsaved edits from before the
  // last refresh and restore those on top, so a reload doesn't silently
  // throw away work that was never committed with Save Lineup. The draft is
  // scoped per team, so switching teams never applies one team's edits onto
  // another's roster.
  useEffect(() => {
    const base = assignSlots(players)
    const draft = user?.id && currentTeamId ? readLineupDraft(user.id, currentTeamId) : null
    setRoster(draft ? applyLineupDraft(base, draft) : base)
    setSelectedPlayer(null)
  }, [players, user?.id, currentTeamId])

  // Mirrors the current lineup to localStorage while it differs from the
  // server's version, and clears it once it doesn't — whether because of a
  // Reset, or because Save Lineup just synced it back to matching.
  useEffect(() => {
    if (!user?.id || !currentTeamId) return
    if (changedTeamIds.length > 0) {
      const draft: LineupDraft = {}
      for (const p of roster) draft[p.id] = { slot: p.slot, isStarter: p.isStarter }
      writeLineupDraft(user.id, currentTeamId, draft)
    } else {
      clearLineupDraft(user.id, currentTeamId)
    }
  }, [roster, changedTeamIds, user?.id, currentTeamId])

  // Map slot keys to players
  const slotToPlayer: Record<string, MyTeamPlayer | undefined> = {}

  // First pass: assign players to their exact slot
  for (const player of roster) {
    if (player.slot === 'BN') continue
    if (player.slot === 'IR') continue
    slotToPlayer[player.slot] = player
  }

  // Bench players
  const benchPlayers = roster.filter((p) => p.slot === 'BN')
  BENCH_SLOTS.forEach((_, i) => {
    const key = `BN_${i}`
    slotToPlayer[key] = benchPlayers[i]
  })

  // IR players
  const irPlayers = roster.filter((p) => p.slot === 'IR')
  slotToPlayer['IR'] = irPlayers[0]

  const handleDragStart = (e: React.DragEvent, playerId: string) => {
    e.dataTransfer.effectAllowed = 'move'
    dragPayload.current = playerId
    setDraggingId(playerId)
  }

  const handleDragEnd = () => {
    setDraggingId(null)
    setDragOverSlot(null)
    dragPayload.current = null
  }

  const handleDragOver = (e: React.DragEvent, slotKey: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverSlot(slotKey)
  }

  const handleDragLeave = () => {
    setDragOverSlot(null)
  }

  const handleDrop = (e: React.DragEvent, targetSlotKey: string) => {
    e.preventDefault()
    setDragOverSlot(null)

    const sourceId = dragPayload.current
    if (!sourceId) return

    const sourcePlayer = roster.find((p) => p.id === sourceId)
    if (!sourcePlayer) return

    // Normalise slot key to generic slot type
    const targetSlotType = targetSlotKey.startsWith('BN_') ? 'BN' : targetSlotKey

    // Validate position eligibility
    if (!canFit(sourcePlayer.position, targetSlotType)) return

    const targetPlayer = slotToPlayer[targetSlotKey]

    setRoster((prev) => {
      const updated = prev.map((p) => {
        if (p.id === sourceId) {
          // Determine starter status
          const isStarter = !targetSlotType.startsWith('BN') && targetSlotType !== 'IR'
          return { ...p, slot: targetSlotType, isStarter }
        }
        if (targetPlayer && p.id === targetPlayer.id) {
          // Swap: move target player to source player's old slot
          const sourceSlotType = sourcePlayer.slot
          const isStarter = !sourceSlotType.startsWith('BN') && sourceSlotType !== 'IR'
          return { ...p, slot: sourceSlotType, isStarter }
        }
        return p
      })
      return updated
    })
  }

  // A team defense is rostered by `defId` and has no row in `nfl_players`, so
  // there is nothing for the card to fetch — the roster row is all there is.
  const openCard = (player: MyTeamPlayer) => {
    if (player.position === 'DEF') return
    setSelectedPlayer(player)
  }

  const starters = roster.filter((p) => p.isStarter)
  const totalProjected = starters.reduce((s, p) => s + p.projectedPoints, 0)

  // Undo any drag-and-drop edits by re-slotting the roster as it came back
  // from the API, rather than emptying the page.
  const resetRoster = () => {
    setRoster(assignSlots(players))
    setSelectedPlayer(null)
    setSaveError(null)
  }

  // Recompute the highest-projected starting lineup from whoever isn't on IR,
  // leaving IR'd players in place. Like drag-and-drop, this only updates local
  // state — nothing reaches the backend until Save Lineup is clicked.
  const optimizeRoster = () => {
    setRoster((prev) => {
      const reservedPlayers = prev.filter((p) => p.slot === 'IR')
      const available = prev.filter((p) => p.slot !== 'IR')
      return [...optimizeLineup(available), ...reservedPlayers]
    })
  }

  // Commits the current lineup to the backend: one PUT per changed, savable
  // team, batched into a single click rather than one call per drag or
  // optimize. Imported teams are skipped even if their starters changed — see
  // `savableChangedTeamIds` above. On success the baseline is refetched so the
  // dirty check (and a later Reset) compares against what the server now has.
  const saveLineup = async () => {
    setSaving(true)
    setSaveError(null)

    const results = await Promise.all(
      savableChangedTeamIds.map((teamId) =>
        saveFantasyLineup(teamId, currentByTeam.get(teamId) ?? { playerIds: [], defIds: [] }),
      ),
    )

    setSaving(false)

    const failed = results.filter((r) => !r.ok)
    if (failed.length > 0) {
      setSaveError(failed.map((r) => r.error).join(' '))
      return
    }

    refetch()
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-center px-4">
        <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
          <Users size={32} className="text-gray-600" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Sign in to view your roster</h2>
        <p className="text-sm text-gray-400 max-w-sm mb-6">
          Log in to see your fantasy team roster, projected scores, and manage your lineup.
        </p>
        <Link
          to="/login"
          className="px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-colors"
        >
          Log In
        </Link>
      </div>
    )
  }

  if (!teamsLoading && teams.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-center px-4">
        <div className="w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center mb-4">
          <Users size={32} className="text-gray-600" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">No fantasy teams yet</h2>
        <p className="text-sm text-gray-400 max-w-sm mb-6">
          Create a league or import one from Sleeper or ESPN to see a roster here.
        </p>
        <div className="flex items-center gap-3">
          <Link
            to="/create-league"
            className="px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-colors"
          >
            New League
          </Link>
          <Link
            to="/import-league"
            className="px-5 py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 font-semibold rounded-lg transition-colors"
          >
            Import League
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Page header */}
      <div className="bg-gray-900 border-b border-gray-700 px-4 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-white">My Team</h1>
              <TeamSwitcher />
            </div>
            <p className="text-sm text-gray-400 mt-0.5">
              My Team · Drag players to swap positions
              {(rosterLoading || teamsLoading) && (
                <span className="ml-2 inline-flex items-center gap-1 text-gray-500">
                  <Loader2 size={12} className="animate-spin" />
                  Loading roster…
                </span>
              )}
              {!rosterLoading && !teamsLoading && isDirty && !saving && (
                <span className="ml-2 text-yellow-400">· Unsaved changes</span>
              )}
              {!rosterLoading && !teamsLoading && !saving && lockedChangedTeamIds.length > 0 && (
                <span className="ml-2 text-gray-500">
                  · Imported league changes can't be saved here
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="text-right hidden sm:block">
              <p className="text-xs text-gray-400">Projected Score</p>
              <p className="text-2xl font-black text-green-400">{totalProjected.toFixed(1)}</p>
            </div>
            <button
              onClick={optimizeRoster}
              disabled={roster.length === 0}
              className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:hover:bg-gray-800 text-gray-300 text-sm rounded-lg border border-gray-700 transition-colors"
            >
              <Sparkles size={14} />
              <span className="hidden sm:block">Optimize Lineup</span>
            </button>
            <button
              onClick={resetRoster}
              disabled={saving}
              className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-300 text-sm rounded-lg border border-gray-700 transition-colors"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:block">Reset</span>
            </button>
            <button
              onClick={saveLineup}
              disabled={!canSave || saving}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:hover:bg-green-600 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span className="hidden sm:block">{saving ? 'Saving…' : 'Save Lineup'}</span>
            </button>
          </div>
        </div>
        {saveError && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-red-400">
            <AlertCircle size={13} />
            {saveError}
          </p>
        )}
      </div>

      <div className="px-4 sm:px-6 py-6">
        <div className="flex gap-6">
          {/* Roster column */}
          <div className="flex-1 min-w-0">
            {/* Starters */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wide">Starters</h2>
                <span className="text-xs text-gray-500">
                  Proj: <span className="text-white font-semibold">{totalProjected.toFixed(1)}</span>
                </span>
              </div>
              <div className="space-y-2">
                {STARTER_SLOTS.map((slot) => {
                  const p = slotToPlayer[slot]
                  return (
                    <RosterSlot
                      key={slot}
                      slotLabel={slot}
                      slotKey={slot}
                      player={p}
                      trends={trends}
                      trendsLoading={trendsLoading}
                      draggingId={draggingId}
                      dragOverSlot={dragOverSlot}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={openCard}
                    />
                  )
                })}
              </div>
            </div>

            {/* Bench */}
            <div className="mb-6">
              <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wide mb-3">Bench</h2>
              <div className="space-y-2">
                {BENCH_SLOTS.map((_, i) => {
                  const key = `BN_${i}`
                  const p = slotToPlayer[key]
                  return (
                    <RosterSlot
                      key={key}
                      slotLabel="BN"
                      slotKey={key}
                      player={p}
                      trends={trends}
                      trendsLoading={trendsLoading}
                      draggingId={draggingId}
                      dragOverSlot={dragOverSlot}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={openCard}
                    />
                  )
                })}
              </div>
            </div>

            {/* IR */}
            <div>
              <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wide mb-3">
                Injured Reserve
              </h2>
              <div className="space-y-2">
                {IR_SLOTS.map((slot) => {
                  const p = slotToPlayer[slot]
                  return (
                    <RosterSlot
                      key={slot}
                      slotLabel="IR"
                      slotKey={slot}
                      player={p}
                      trends={trends}
                      trendsLoading={trendsLoading}
                      draggingId={draggingId}
                      dragOverSlot={dragOverSlot}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={openCard}
                    />
                  )
                })}
              </div>
            </div>

            {/* Legend */}
            <div className="mt-6 p-4 bg-gray-900 rounded-xl border border-gray-800">
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-3">Status Legend</p>
              <div className="flex flex-wrap gap-4">
                {Object.entries(statusConfig).map(([status, { icon: Icon, color, label }]) => (
                  <div key={status} className="flex items-center gap-1.5">
                    <Icon size={13} className={color} />
                    <span className="text-xs text-gray-400">{label}</span>
                  </div>
                ))}
              </div>

              {/* What the sparkline on each row is actually saying — a shape and a
                  signed number mean nothing without the comparison behind them. */}
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mt-4 mb-2">
                Trend
              </p>
              <p className="text-xs text-gray-400 leading-relaxed">
                The line is each player's last six scored weeks, with their season average as the
                faint rule through it. The number is their last {RECENT_WEEKS} weeks against that
                average — above it means they're outscoring their own pace. Until a player has two
                games in the current season there is no trend to draw, so the line falls back to
                their last season with form in it and the year is shown beside it. Click a player
                for the week-by-week breakdown.
              </p>
            </div>
          </div>

        </div>
      </div>

      {selectedPlayer && (
        <PlayerCardModal
          playerId={selectedPlayer.id}
          seed={{
            name: selectedPlayer.name,
            position: selectedPlayer.position,
            teamKey: selectedPlayer.teamKey,
            headshotUrl: selectedPlayer.headshotUrl,
          }}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
  )
}
