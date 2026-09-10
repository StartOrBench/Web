import type { RosterConfig, RulesetV1, ScoringPreset } from '@/lib/api'

// Helpers for reading the `leagueRules` JSON blob that /fantasy/leagues/{id}
// returns. Natively-created leagues store a RulesetV1 there, but leagues
// imported from a provider (Sleeper, ESPN…) store that provider's own shape —
// so the blob is validated at runtime rather than blindly cast.

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

const ROSTER_KEYS = [
  'qb',
  'rb',
  'wr',
  'te',
  'flex',
  'superflex',
  'k',
  'def',
  'maxRosterSize',
] as const

/**
 * Narrow an unknown `leagueRules` blob to a RulesetV1, or return null when it
 * isn't one (a provider-imported league, or a future schema version).
 */
export function parseRulesetV1(rules: unknown): RulesetV1 | null {
  if (typeof rules !== 'object' || rules === null) return null

  const { schemaVersion, scoring, roster } = rules as Record<string, unknown>

  if (!isNumber(schemaVersion) || schemaVersion !== 1) return null
  if (typeof scoring !== 'object' || scoring === null) return null
  if (typeof roster !== 'object' || roster === null) return null

  const scoringRecord = scoring as Record<string, unknown>
  if (
    !isNumber(scoringRecord.passingYardsPerPoint) ||
    !isNumber(scoringRecord.receptionPoints)
  ) {
    return null
  }

  const rosterRecord = roster as Record<string, unknown>
  if (!ROSTER_KEYS.every((key) => isNumber(rosterRecord[key]))) return null

  return rules as RulesetV1
}

/** Reverse the ScoringPreset the commissioner picked from the stored point values. */
export function scoringPresetOf(rules: RulesetV1): ScoringPreset {
  if (rules.scoring.receptionPoints >= 1) return 'FULL_PPR'
  if (rules.scoring.receptionPoints > 0) return 'HALF_PPR'
  return 'STANDARD'
}

export const SCORING_LABELS: Record<ScoringPreset, string> = {
  STANDARD: 'Standard',
  HALF_PPR: 'Half PPR',
  FULL_PPR: 'Full PPR',
}

/** A superflex slot is what distinguishes the SUPERFLEX roster preset. */
export function rosterFormatLabel(rules: RulesetV1): string {
  return rules.roster.superflex > 0 ? 'Superflex' : 'Standard'
}

export interface LineupSlot {
  label: string
  count: number
}

/**
 * The starting lineup as displayable slots, skipping positions the preset
 * doesn't use (superflex is 0 in a standard league).
 */
export function startingSlots(roster: RosterConfig): Array<LineupSlot> {
  const slots: Array<LineupSlot> = [
    { label: 'QB', count: roster.qb },
    { label: 'RB', count: roster.rb },
    { label: 'WR', count: roster.wr },
    { label: 'TE', count: roster.te },
    { label: 'FLEX', count: roster.flex },
    { label: 'SUPERFLEX', count: roster.superflex },
    { label: 'K', count: roster.k },
    { label: 'DEF', count: roster.def },
  ]
  return slots.filter((slot) => slot.count > 0)
}

/** Total starters, i.e. everything in the lineup that isn't a bench spot. */
export function startersCount(roster: RosterConfig): number {
  return startingSlots(roster).reduce((total, slot) => total + slot.count, 0)
}
