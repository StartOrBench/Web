// The current NFL week, resolved entirely client-side.
//
// The Spring API has no current-week endpoint, so this goes straight to
// Sleeper's public state endpoint (the same source LIVE_TICKER_DESIGN.md picked)
// with local date math as the offline fallback. It deliberately lives outside
// `api.ts`, which is the Spring API surface — this URL is a different host and
// needs no bearer token.

const STATE_URL = 'https://api.sleeper.app/v1/state/nfl'

export const FIRST_WEEK = 1
export const LAST_WEEK = 18

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

/** Only the regular season has a week label worth showing. */
function clampWeek(week: number): number {
  if (!Number.isFinite(week)) return FIRST_WEEK
  return Math.min(LAST_WEEK, Math.max(FIRST_WEEK, Math.trunc(week)))
}

/** First Monday of September — Labor Day, which the schedule hangs off of. */
function laborDay(year: number): Date {
  const sept1 = new Date(year, 8, 1)
  // getDay(): 0 = Sunday, 1 = Monday. Sunday needs a single day, every other
  // day needs however many are left until the next Monday.
  const offset = (8 - sept1.getDay()) % 7
  return new Date(year, 8, 1 + offset)
}

/**
 * The season a date belongs to, as the year it kicked off in.
 *
 * January and February belong to the season that started the previous autumn,
 * so those months step back a year — otherwise the playoffs would read as part
 * of the season that hasn't started yet.
 */
export function computeNflSeason(now: Date): number {
  return now.getMonth() <= 1 ? now.getFullYear() - 1 : now.getFullYear()
}

/**
 * Week number derived from the calendar alone — the fallback for when Sleeper
 * is unreachable.
 *
 * Week 1 kicks off the Thursday after Labor Day, and a fantasy week rolls over
 * on Tuesday, so the week-1 anchor is the Tuesday right after Labor Day.
 * Anything before the season clamps to week 1, anything after to week 18.
 */
export function computeNflWeek(now: Date): number {
  const anchor = new Date(laborDay(computeNflSeason(now)).getTime() + DAY_MS)
  return clampWeek(Math.floor((now.getTime() - anchor.getTime()) / WEEK_MS) + 1)
}

interface SleeperNflState {
  week?: number
  display_week?: number
}

let pending: Promise<number> | null = null

/**
 * The live NFL week, cached for the page load so the dashboard and the profile
 * page share one request.
 *
 * Prefers Sleeper's `display_week` — the week their own UI shows — because plain
 * `week` counts *preseason* weeks while the season type is `pre`. Failures fall
 * back to `computeNflWeek` rather than rejecting; a slightly-off week beats a
 * blank one.
 */
export function fetchNflWeek(): Promise<number> {
  pending ??= fetch(STATE_URL)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Sleeper state ${res.status}`)
      const state: SleeperNflState = await res.json()
      const week = state.display_week ?? state.week
      if (week == null) throw new Error('Sleeper state carried no week')
      return clampWeek(week)
    })
    .catch((err) => {
      console.error('fetchNflWeek error:', err)
      // Not worth caching a failure — drop it so a later caller can retry
      // instead of every widget being stuck on the estimate all session.
      pending = null
      return computeNflWeek(new Date())
    })
  return pending
}
