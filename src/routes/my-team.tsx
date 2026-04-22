import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, useRef, useEffect } from 'react'
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  GripVertical,
  RotateCcw,
  Info,
  Loader2,
  Users,
} from 'lucide-react'

import PositionBadge from '@/components/ui/PositionBadge'
import PlayerHeadshot from '@/components/ui/PlayerHeadshot'
import { getTeamBadgeStyle, type MyTeamPlayer } from '@/data/dummy'
import {
  getFantasyRosterByUser,
  getPlayerById,
  type UserDto,
} from '@/lib/api'

function getStoredUser(): UserDto | null {
  try {
    const raw = localStorage.getItem('user')
    return raw ? (JSON.parse(raw) as UserDto) : null
  } catch {
    return null
  }
}

export const Route = createFileRoute('/my-team')({
  component: MyTeamPage,
})

// ─── Slot definitions ─────────────────────────────────────────────────────────

const STARTER_SLOTS = ['QB', 'RB1', 'RB2', 'WR1', 'WR2', 'TE', 'FLEX', 'K', 'DEF']
const BENCH_SLOTS = ['BN', 'BN', 'BN', 'BN']
const IR_SLOTS = ['IR']

const slotToPositions: Record<string, string[]> = {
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

// ─── Trend indicator ─────────────────────────────────────────────────────────

function TrendIndicator({ current, last }: { current: number; last: number }) {
  const diff = current - last
  if (Math.abs(diff) < 1) return <Minus size={12} className="text-gray-500" />
  return diff > 0 ? (
    <TrendingUp size={12} className="text-green-400" />
  ) : (
    <TrendingDown size={12} className="text-red-400" />
  )
}

// ─── Player Card ──────────────────────────────────────────────────────────────

interface PlayerCardProps {
  player: MyTeamPlayer
  isDragging: boolean
  isDragOver: boolean
  onDragStart: (e: React.DragEvent, playerId: string) => void
  onDragEnd: () => void
  onClick: (player: MyTeamPlayer) => void
}

function PlayerCard({
  player,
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
      <div className="flex flex-col items-end gap-1 flex-shrink-0">
        <div className="flex items-center gap-1">
          <StatusIcon size={12} className={color} />
          <span className={`text-xs ${color} hidden sm:block`}>{label}</span>
        </div>
        <div className="flex items-center gap-1">
          <TrendIndicator current={player.projectedPoints} last={player.lastWeekPoints} />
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

// ─── Player Detail Sidebar ───────────────────────────────────────────────────

function PlayerSidebar({
  player,
  onClose,
}: {
  player: MyTeamPlayer
  onClose: () => void
}) {
  const { icon: StatusIcon, color, label } = statusConfig[player.status]
  const diff = player.projectedPoints - player.lastWeekPoints

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl p-5 sticky top-4">
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Player Detail</h3>
        <button
          onClick={onClose}
          className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-col items-center text-center mb-4">
        <PlayerHeadshot
          src={player.headshotUrl}
          alt={player.name}
          size={72}
          className="rounded-xl border-2 border-gray-600 mb-3"
        />
        <h2 className="text-lg font-black text-white">{player.name}</h2>
        <div className="flex items-center gap-2 mt-1">
          <PositionBadge position={player.position} />
          <span className="text-sm font-semibold px-1.5 py-0.5 rounded" style={getTeamBadgeStyle(player.teamKey)}>
              {player.teamName}
            </span>
        </div>
        <div className={`flex items-center gap-1 mt-2 ${color}`}>
          <StatusIcon size={14} />
          <span className="text-xs font-medium">{label}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-gray-700/50 rounded-lg p-3 text-center">
          <p className="text-xs text-gray-400 mb-1">Projected</p>
          <p className="text-xl font-black text-white">{player.projectedPoints.toFixed(1)}</p>
        </div>
        <div className="bg-gray-700/50 rounded-lg p-3 text-center">
          <p className="text-xs text-gray-400 mb-1">Last Week</p>
          <p className="text-xl font-black text-gray-300">{player.lastWeekPoints.toFixed(1)}</p>
        </div>
      </div>

      <div className={`flex items-center justify-center gap-1 text-xs py-2 px-3 rounded-lg ${
        diff > 0 ? 'bg-green-500/10 text-green-400' :
        diff < 0 ? 'bg-red-500/10 text-red-400' :
        'bg-gray-700/50 text-gray-400'
      }`}>
        {diff > 0 ? <TrendingUp size={13} /> : diff < 0 ? <TrendingDown size={13} /> : <Minus size={13} />}
        <span>
          {diff > 0 ? '+' : ''}{diff.toFixed(1)} pts vs last week
        </span>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-700">
        <p className="text-xs text-gray-500 flex items-center gap-1">
          <Info size={11} />
          Drag the card to move this player to a different slot
        </p>
      </div>
    </div>
  )
}

// ─── My Team Page ─────────────────────────────────────────────────────────────

// Slot-assignment heuristic: pick the best matching starter slot for a player
const STARTER_SLOT_ORDER: Array<{ slot: string; positions: string[] }> = [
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

function assignSlots(players: MyTeamPlayer[]): MyTeamPlayer[] {
  const usedSlots = new Set<string>()
  const starters: MyTeamPlayer[] = []
  const bench: MyTeamPlayer[] = []

  for (const player of players) {
    let assigned = false
    for (const { slot, positions } of STARTER_SLOT_ORDER) {
      if (!usedSlots.has(slot) && positions.includes(player.position)) {
        usedSlots.add(slot)
        starters.push({ ...player, slot, isStarter: true })
        assigned = true
        break
      }
    }
    if (!assigned) {
      bench.push({ ...player, slot: 'BN', isStarter: false })
    }
  }

  return [...starters, ...bench]
}

function MyTeamPage() {
  const user = getStoredUser()
  const [roster, setRoster] = useState<MyTeamPlayer[]>([])
  const [rosterLoading, setRosterLoading] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<MyTeamPlayer | null>(null)
  const dragPayload = useRef<string | null>(null)

  // Load real roster for the logged-in user directly via userId
  useEffect(() => {
    if (!user?.id) return

    let cancelled = false
    setRosterLoading(true)

    getFantasyRosterByUser(user.id).then(async (entries) => {
      if (cancelled || entries.length === 0) {
        if (!cancelled) setRosterLoading(false)
        return
      }

      // Fetch player summary for each roster entry that has a playerId
      const playerSummaries = await Promise.all(
        entries.map((entry) =>
          entry.playerId ? getPlayerById(entry.playerId) : Promise.resolve(null)
        )
      )

      if (cancelled) return

      const mapped: MyTeamPlayer[] = entries
        .flatMap((entry, i) => {
          // Defense placeholder — no endpoint yet, render with zeroed stats
          if (!entry.playerId && entry.defId) {
            const def: MyTeamPlayer = {
              id: entry.defId,
              name: entry.teamAbbr ? `${entry.teamAbbr} Defense` : 'Team Defense',
              position: 'DEF',
              teamKey: entry.teamAbbr ?? '',
              teamName: entry.teamAbbr ?? '',
              projectedPoints: 0,
              lastWeekPoints: 0,
              status: 'active',
              headshotUrl: '',
              isStarter: entry.is_starter,
              slot: 'BN',
            }
            return [def]
          }

          const summary = playerSummaries[i]
          if (!summary) return []
          const player: MyTeamPlayer = {
            id: entry.playerId ?? String(entry.id),
            name: summary.name,
            position: summary.Position,
            teamKey: '',
            teamName: '',
            projectedPoints: Number(summary.projectedPoints ?? 0),
            lastWeekPoints: Number(summary.previousWeekPoints ?? 0),
            status: 'active',
            headshotUrl: '',
            isStarter: entry.is_starter,
            slot: 'BN',
          }
          return [player]
        })

      if (mapped.length > 0) {
        setRoster(assignSlots(mapped))
      }
      setRosterLoading(false)
    }).catch(() => {
      if (!cancelled) setRosterLoading(false)
    })

    return () => { cancelled = true }
  }, [])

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

  const starters = roster.filter((p) => p.isStarter)
  const totalProjected = starters.reduce((s, p) => s + p.projectedPoints, 0)

  const resetRoster = () => {
    setRoster([])
    setSelectedPlayer(null)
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

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Page header */}
      <div className="bg-gray-900 border-b border-gray-700 px-4 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white">My Team</h1>
            <p className="text-sm text-gray-400 mt-0.5">
              My Team · Drag players to swap positions
              {rosterLoading && (
                <span className="ml-2 inline-flex items-center gap-1 text-gray-500">
                  <Loader2 size={12} className="animate-spin" />
                  Loading roster…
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
              onClick={resetRoster}
              className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg border border-gray-700 transition-colors"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:block">Reset</span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-6">
        <div className={`flex gap-6 ${selectedPlayer ? 'flex-col lg:flex-row' : ''}`}>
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
                      draggingId={draggingId}
                      dragOverSlot={dragOverSlot}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={setSelectedPlayer}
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
                      draggingId={draggingId}
                      dragOverSlot={dragOverSlot}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={setSelectedPlayer}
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
                      draggingId={draggingId}
                      dragOverSlot={dragOverSlot}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={setSelectedPlayer}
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
            </div>
          </div>

          {/* Sidebar */}
          {selectedPlayer && (
            <div className="lg:w-72 flex-shrink-0">
              <PlayerSidebar
                player={selectedPlayer}
                onClose={() => setSelectedPlayer(null)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
