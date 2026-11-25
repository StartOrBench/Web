import { useEffect, useState } from 'react'

import type { NflPlayerSeasonStats, NflPlayerSummary } from '@/lib/api'
import {
  getActivePlayerDirectory,
  getPlayerById,
  getPlayerSeasonStats,
  getTeam,
} from '@/lib/api'
import { computeNflSeason } from '@/lib/nflWeek'

// ─── Card shape ───────────────────────────────────────────────────────────────

export interface PlayerCardStat {
  label: string
  /** Pre-formatted for display; '—' when the season line has no row. */
  value: string
}

export interface PlayerCardData {
  firstName: string
  lastName: string
  /** Null for a team defense, which has no jersey number. */
  number: number | null
  position: string
  teamKey: string
  /** City only ("Kansas City"), per the card's team block. */
  teamName: string
  teamPrimary: string
  teamSecondary: string
  headshotUrl: string
  /** The season the stats actually came from, or null when none was found. */
  season: number | null
  /** Which scoring the point totals are on. Always PPR — see `toStats`. */
  scoring: string
  /**
   * Positional rank ("TE6"). Always null: the Spring API exposes no ranking
   * endpoint, so there is nothing to derive one from without pulling every
   * player at the position. Kept in the shape so the card can fill it in
   * unchanged once an endpoint exists.
   */
  posRank: string | null
  games: number | null
  /** The six stat cells, in the order the card lays them out. */
  stats: Array<PlayerCardStat>
  /** Latest injury report status (e.g. "Questionable"); null when not on the report. */
  injuryStatus: string | null
}

/**
 * What the calling screen already knows about the player. Roster rows and search
 * results each hold a different slice, and a team defense has no row in
 * `nfl_players` at all, so whatever the caller has seeds the card and the fetch
 * only fills the gaps.
 */
export interface PlayerCardSeed {
  name?: string
  position?: string
  teamKey?: string
  number?: number
  headshotUrl?: string
}

// The card is team-themed, so an unknown team still needs a palette. This is a
// neutral warm dark rather than a guessed team color, with the design's gold
// kept as the accent so the name and rule stay legible against it.
const NEUTRAL_PRIMARY = '#26211D'
const NEUTRAL_SECONDARY = '#FFB612'

/**
 * `nfl_team_info` stores colors as bare six-digit hex ("E31837"), which is not
 * a valid CSS color — the `#` has to go back on. Written to tolerate either
 * form so a future reseed that keeps the `#` doesn't produce "##E31837".
 */
function toCssHex(color: string | null | undefined, fallback: string): string {
  const hex = color?.trim().replace(/^#/, '') ?? ''
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : fallback
}

// ─── Stat cells ───────────────────────────────────────────────────────────────

const DASH = '—'

function fixed(value: number | null | undefined, digits: number): string {
  return value == null || !Number.isFinite(value) ? DASH : value.toFixed(digits)
}

function perGame(total: number, games: number): number | null {
  return games > 0 ? total / games : null
}

/**
 * The fifth and sixth cells are position-dependent: volume means attempts and
 * completions for a quarterback, carries for a back, and targets for a receiver.
 */
function volumeCells(
  position: string,
  s: NflPlayerSeasonStats,
): Array<PlayerCardStat> {
  switch (position.toUpperCase()) {
    case 'QB':
      return [
        { label: 'Attempts', value: fixed(s.attempts, 0) },
        { label: 'Comp', value: fixed(s.completions, 0) },
      ]
    case 'RB':
      return [
        { label: 'Carries', value: fixed(s.carries, 0) },
        { label: 'Rec', value: fixed(s.receptions, 0) },
      ]
    default:
      return [
        { label: 'Targets', value: fixed(s.targets, 0) },
        { label: 'Rec', value: fixed(s.receptions, 0) },
      ]
  }
}

/** The labels of the two position-dependent cells, with no values behind them. */
function emptyVolumeCells(position: string): Array<PlayerCardStat> {
  switch (position.toUpperCase()) {
    case 'QB':
      return [
        { label: 'Attempts', value: DASH },
        { label: 'Comp', value: DASH },
      ]
    case 'RB':
      return [
        { label: 'Carries', value: DASH },
        { label: 'Rec', value: DASH },
      ]
    default:
      return [
        { label: 'Targets', value: DASH },
        { label: 'Rec', value: DASH },
      ]
  }
}

/**
 * Every cell comes off the one season row, so the six numbers are all from the
 * same source and the same games. Points are the PPR column — the card labels
 * them as such, and the cells next to them (receptions, targets) are the ones
 * PPR scoring turns on.
 */
function toStats(
  position: string,
  s: NflPlayerSeasonStats,
): Array<PlayerCardStat> {
  const totalYards = s.passingYards + s.rushingYards + s.receivingYards
  const totalTds = s.passingTds + s.rushingTds + s.receivingTds + s.specialTeamsTds

  return [
    { label: 'Avg pts', value: fixed(perGame(s.fantasyPointsPpr ?? 0, s.games), 1) },
    { label: 'Total pts', value: fixed(s.fantasyPointsPpr, 1) },
    { label: 'TDs', value: fixed(totalTds, 0) },
    { label: 'Yds / g', value: fixed(perGame(totalYards, s.games), 1) },
    ...volumeCells(position, s),
  ]
}

/**
 * What the card can show without a season row. `/players/{id}` aggregates the
 * weekly table, so it covers the two points cells and nothing else — the
 * yardage, touchdown and volume columns only exist on the seasonal row.
 *
 * Those two points are the *standard* column (`fantasy_points`), not PPR, so
 * the caller relabels the scoring to match rather than claiming PPR numbers.
 */
function toSummaryStats(
  position: string,
  summary: NflPlayerSummary | null,
): Array<PlayerCardStat> {
  return [
    { label: 'Avg pts', value: fixed(summary?.avgFantasyPoints, 1) },
    { label: 'Total pts', value: fixed(summary?.totalFantasyPoints, 1) },
    { label: 'TDs', value: DASH },
    { label: 'Yds / g', value: DASH },
    ...emptyVolumeCells(position),
  ]
}

// ─── Name splitting ───────────────────────────────────────────────────────────

/**
 * The card stacks the name on two lines, so a full name from `/players` has to
 * be split. Everything before the last token is the first line, which keeps
 * "Amon-Ra St. Brown" reading as "AMON-RA / ST. BROWN" rather than losing "St.".
 */
function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/)
  if (parts.length < 2) return { firstName: fullName.trim(), lastName: '' }
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface PlayerCardState {
  card: PlayerCardData | null
  loading: boolean
  /** True when nothing could be resolved for the id at all. */
  notFound: boolean
}

/**
 * Everything the broadcast player card renders, assembled from the player
 * directory (name, number, team, headshot), `/teams/{key}` (city and the two
 * team colors the card is themed on) and `/stats/{season}/playerStats/{id}`
 * (the six stat cells).
 *
 * The season isn't a parameter because the API has no "current season" endpoint:
 * it's derived from the calendar and, since a season that has only just kicked
 * off has no seasonal row yet, falls back one year when the current one 404s.
 *
 * Pass `null` to hold the hook idle — the card is opened from a click, so it
 * shouldn't fetch until there's a player to fetch.
 */
export function usePlayerCard(
  playerId: string | null,
  seed?: PlayerCardSeed,
): PlayerCardState {
  const [card, setCard] = useState<PlayerCardData | null>(null)
  const [loading, setLoading] = useState(false)
  const [notFound, setNotFound] = useState(false)

  // Seeded fields are spread into the effect's deps individually: `seed` itself
  // is usually a fresh object each render, which would refetch on every one.
  const seedName = seed?.name
  const seedPosition = seed?.position
  const seedTeamKey = seed?.teamKey
  const seedNumber = seed?.number
  const seedHeadshot = seed?.headshotUrl

  useEffect(() => {
    if (!playerId) {
      setCard(null)
      setLoading(false)
      setNotFound(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setNotFound(false)

    const load = async () => {
      // The directory is the only source of jersey number and headshot; the
      // summary covers players missing from it (inactive, or a stale cache).
      const [directory, summary] = await Promise.all([
        getActivePlayerDirectory(),
        getPlayerById(playerId),
      ])
      if (cancelled) return

      const full = directory.get(playerId)

      const fullName = full?.fullName ?? summary?.name ?? seedName ?? ''
      const position = full?.position ?? summary?.position ?? seedPosition ?? ''
      const teamKey = full?.teamKey ?? seedTeamKey ?? ''

      if (!fullName) {
        setNotFound(true)
        setCard(null)
        return
      }

      // Team and stats are independent, so they go out together. The season
      // walks back at most one year: further than that and the card would be
      // quietly showing a line from a player's distant past.
      const thisSeason = computeNflSeason(new Date())
      const [team, current] = await Promise.all([
        teamKey ? getTeam(teamKey) : Promise.resolve(null),
        getPlayerSeasonStats(playerId, thisSeason),
      ])
      // TS doesn't re-widen `cancelled` across repeated `await`s in the same
      // function, so it wrongly sees these as dead — but the cleanup below can
      // still flip it between awaits.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (cancelled) return

      const stats = current ?? (await getPlayerSeasonStats(playerId, thisSeason - 1))
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- see comment above
      if (cancelled) return

      const { firstName, lastName } = splitName(fullName)

      setCard({
        firstName,
        lastName,
        number: full?.number ?? seedNumber ?? null,
        position,
        teamKey,
        teamName: team?.city ?? teamKey,
        teamPrimary: toCssHex(team?.color1, NEUTRAL_PRIMARY),
        teamSecondary: toCssHex(team?.color2, NEUTRAL_SECONDARY),
        headshotUrl: full?.headshotUrl ?? seedHeadshot ?? '',
        // `/players/{id}` aggregates whatever the latest season in the weekly
        // table is, which is the season the calendar points at.
        season: stats?.season ?? (summary ? thisSeason : null),
        scoring: stats ? 'PPR' : 'Std',
        posRank: null,
        games: stats?.games ?? null,
        stats: stats
          ? toStats(position, stats)
          : toSummaryStats(position, summary),
        injuryStatus: summary?.injuryStatus ?? null,
      })
    }

    load()
      .catch(() => {
        // Each helper in api.ts already logs and falls back, so reaching here
        // means something unexpected — surface it as "not found" rather than
        // leaving the modal spinning.
        if (!cancelled) setNotFound(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [playerId, seedName, seedPosition, seedTeamKey, seedNumber, seedHeadshot])

  return { card, loading, notFound }
}
