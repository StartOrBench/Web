import type { MyTeamPlayer } from '@/data/dummy'
import type { RosterConfig } from '@/lib/api'

// ─── Slot layout ──────────────────────────────────────────────────────────────
// A league's starter slots come from its `RosterConfig`. Imported leagues only
// carry one once they've been re-imported, so anything without a config gets
// the standard layout below.

export const DEFAULT_ROSTER_CONFIG: RosterConfig = {
  qb: 1,
  rb: 2,
  wr: 2,
  te: 1,
  flex: 1,
  superflex: 0,
  k: 1,
  def: 1,
  maxRosterSize: 15,
  benchSize: 4,
}

const COUNT_FIELDS = [
  'qb', 'rb', 'wr', 'te', 'flex', 'superflex', 'k', 'def', 'maxRosterSize', 'benchSize',
] as const

/** `leagueRules.roster` if it's a complete config, else null. */
export function parseRosterConfig(leagueRules: unknown): RosterConfig | null {
  if (typeof leagueRules !== 'object' || leagueRules === null) return null
  const roster = (leagueRules as { roster?: unknown }).roster
  if (typeof roster !== 'object' || roster === null) return null
  const fields = roster as Record<string, unknown>
  const valid = COUNT_FIELDS.every((f) => Number.isInteger(fields[f]) && (fields[f] as number) >= 0)
  return valid ? (roster as RosterConfig) : null
}

export interface StarterSlot {
  /** Unique per lineup and shown as the label: `QB`, `RB1`, `FLEX2`, … */
  key: string
  positions: Array<string>
}

const ALL_POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'OL', 'DL', 'LB', 'DB']

// Display order, top to bottom. Fill order differs: see `fillOrder`.
const SLOT_TYPES: Array<{ field: keyof RosterConfig; name: string; positions: Array<string> }> = [
  { field: 'qb', name: 'QB', positions: ['QB'] },
  { field: 'rb', name: 'RB', positions: ['RB'] },
  { field: 'wr', name: 'WR', positions: ['WR'] },
  { field: 'te', name: 'TE', positions: ['TE'] },
  { field: 'flex', name: 'FLEX', positions: ['RB', 'WR', 'TE'] },
  { field: 'superflex', name: 'SFLEX', positions: ['QB', 'RB', 'WR', 'TE'] },
  { field: 'k', name: 'K', positions: ['K'] },
  { field: 'def', name: 'DEF', positions: ['DEF'] },
]

/** The league's starter slots in display order; a type with more than one slot is numbered (`RB1`, `RB2`). */
export function starterSlots(config: RosterConfig): Array<StarterSlot> {
  return SLOT_TYPES.flatMap(({ field, name, positions }) => {
    const count = config[field]
    return Array.from({ length: count }, (_, i) => ({
      key: count > 1 ? `${name}${i + 1}` : name,
      positions,
    }))
  })
}

/** Which positions a slot key (a starter key, `BN` or `IR`) accepts. */
export function slotPositions(slots: Array<StarterSlot>, slotKey: string): Array<string> {
  if (slotKey === 'BN' || slotKey === 'IR') return ALL_POSITIONS
  return slots.find((s) => s.key === slotKey)?.positions ?? []
}

/**
 * Fill order: single-position slots first, then FLEX, then SFLEX. A slot that
 * accepts fewer positions has to claim its player before a wider one can take
 * it, and FLEX's positions are a subset of SFLEX's, so filling narrowest-first
 * never strands a player a later slot needed.
 */
function fillOrder(slots: Array<StarterSlot>): Array<StarterSlot> {
  return [...slots].sort((a, b) => a.positions.length - b.positions.length)
}

/** Places `candidates` (in priority order) into the slots; returns who landed where and who didn't. */
function fillSlots(
  slots: Array<StarterSlot>,
  candidates: Array<MyTeamPlayer>,
): { placed: Map<string, MyTeamPlayer>; leftover: Array<MyTeamPlayer> } {
  const remaining = [...candidates]
  const placed = new Map<string, MyTeamPlayer>()
  for (const slot of fillOrder(slots)) {
    const idx = remaining.findIndex((p) => slot.positions.includes(p.position))
    if (idx === -1) continue
    const [player] = remaining.splice(idx, 1)
    placed.set(slot.key, player)
  }
  return { placed, leftover: remaining }
}

/** Starters in display order, then the bench. */
function inSlotOrder(
  slots: Array<StarterSlot>,
  placed: Map<string, MyTeamPlayer>,
  bench: Array<MyTeamPlayer>,
): Array<MyTeamPlayer> {
  const starters = slots.flatMap((s) => {
    const p = placed.get(s.key)
    return p ? [{ ...p, slot: s.key, isStarter: true }] : []
  })
  return [...starters, ...bench.map((p) => ({ ...p, slot: 'BN', isStarter: false }))]
}

/**
 * Picks an exact display slot (RB1 vs RB2, FLEX, …) for each starter. Who
 * starts is the server's `isStarter` flag, not this function's call: the
 * backend stores only a boolean per roster row, so a slot label has to be
 * invented for display, but it can't change the starter set Save would write.
 * The one override is a starter who fits no open slot (an IDP player, or a
 * lineup from before a roster change), who goes to the bench rather than an
 * exact slot it can't back up.
 */
export function assignSlots(players: Array<MyTeamPlayer>, config: RosterConfig): Array<MyTeamPlayer> {
  const slots = starterSlots(config)
  const { placed, leftover } = fillSlots(slots, players.filter((p) => p.isStarter))
  return inSlotOrder(slots, placed, [...leftover, ...players.filter((p) => !p.isStarter)])
}

/**
 * The highest-projected lineup from `players` (anyone available to start, so
 * not IR): each slot, in fill order, takes the best remaining player it
 * accepts, and everyone else is benched.
 */
export function optimizeLineup(players: Array<MyTeamPlayer>, config: RosterConfig): Array<MyTeamPlayer> {
  const slots = starterSlots(config)
  const byProjection = [...players].sort((a, b) => b.projectedPoints - a.projectedPoints)
  const { placed, leftover } = fillSlots(slots, byProjection)
  return inSlotOrder(slots, placed, leftover)
}
