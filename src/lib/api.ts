import { clearSession, getToken } from '@/lib/auth'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

export interface UserDto {
  id: string // matches Java record field "Id" → serialized as "id"
  username: string
  email: string
  firstName: string
  lastName: string
}

/**
 * Outcome of a sign-in attempt. Sign-in is the one flow where the user has to
 * be told *why* it failed, so unlike the read helpers below it carries the
 * reason instead of collapsing everything to `null`.
 */
export type AuthResult =
  | { ok: true; token: string; user: UserDto }
  | { ok: false; error: string }

// The Java `LoginResponse` record serializes the id as `userId`; `id`/`Id` are
// tolerated too so a backend rename doesn't silently produce an empty user id.
interface AuthResponse {
  token?: string
  id?: string
  Id?: string
  userId?: string
  username: string
  email: string
  firstName: string
  lastName: string
}

function toUserDto(data: AuthResponse): UserDto {
  return {
    id: data.userId ?? data.id ?? data.Id ?? '',
    username: data.username,
    email: data.email,
    firstName: data.firstName,
    lastName: data.lastName,
  }
}

/**
 * `fetch` wrapper that targets the API base URL and attaches the stored bearer
 * token. On a 401 it clears the persisted session so a stale token isn't reused.
 * Use this for any endpoint that requires authentication.
 */
export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const token = getToken()
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  if (res.status === 401) clearSession()
  return res
}

/**
 * Exchange a Google ID token (from the "Sign in with Google" flow) for the app's
 * own JWT. Posts the ID token to the backend, which verifies it with Google,
 * upserts the user, and returns a LoginResponse-shaped payload.
 *
 * This is the app's only sign-in path — there is no password login — so its
 * failure modes are reported individually rather than as one generic message.
 */
export async function loginWithGoogle(idToken: string): Promise<AuthResult> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}/oauth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    })
  } catch (err) {
    console.error('loginWithGoogle error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }

  if (res.status === 404 || res.status === 405) {
    // The endpoint isn't deployed. Worth calling out explicitly: it looks
    // identical to a rejected login otherwise, and the fix is a server change.
    return {
      ok: false,
      error:
        'Sign-in is unavailable: the server has no POST /oauth/google endpoint yet.',
    }
  }
  if (res.status === 401 || res.status === 403) {
    return {
      ok: false,
      error: 'Google sign-in was rejected by the server. Please try again.',
    }
  }
  if (!res.ok) {
    return {
      ok: false,
      error: `Sign-in failed (server returned ${res.status}).`,
    }
  }

  try {
    const data = (await res.json()) as AuthResponse
    if (!data.token) {
      return { ok: false, error: 'The server did not return a session token.' }
    }
    return { ok: true, token: data.token, user: toUserDto(data) }
  } catch (err) {
    console.error('loginWithGoogle parse error:', err)
    return { ok: false, error: 'The server returned an unreadable response.' }
  }
}

// ─── User profile ─────────────────────────────────────────────────────────────

export type UpdateUserResult =
  | { ok: true; user: UserDto }
  | { ok: false; error: string; usernameTaken?: boolean }

/**
 * PUT /user/update/{userId} — save changes to the signed-in user's own profile.
 *
 * The whole profile goes up, not just the changed fields: the Java handler takes
 * a `UserDto` record, and record deserialization fills anything omitted with
 * `null` rather than leaving it alone.
 *
 * One server-side caveat: the controller updates first and lets the database's
 * unique constraint on `username` decide, so a name that's already taken comes
 * back as a 500 rather than the 409 handled below. Until it pre-checks, a
 * collision reads as a generic server error.
 */
export async function updateUser(
  userId: string,
  profile: Omit<UserDto, 'id'>,
): Promise<UpdateUserResult> {
  try {
    const res = await apiFetch(`/user/update/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userId, ...profile }),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please sign in again.',
      }
    }
    if (res.status === 409) {
      return {
        ok: false,
        usernameTaken: true,
        error: 'That username is already taken.',
      }
    }
    if (res.status === 404) {
      // The handler returns 404 when the update matches no row, which for a
      // self-edit means the account is gone from under the session.
      return {
        ok: false,
        error: 'That account no longer exists. Please sign in again.',
      }
    }
    if (res.status === 405) {
      return {
        ok: false,
        error: 'The server rejected the request method, so nothing was saved.',
      }
    }
    if (res.status === 400) {
      return {
        ok: false,
        error:
          'The server rejected those details. Please check them and retry.',
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not save your profile (server returned ${res.status}).`,
      }
    }

    const body = (await res.text()).trim()
    if (body === '') {
      return {
        ok: false,
        error: 'The server returned an empty response, so nothing was saved.',
      }
    }

    // The update endpoint returns a `UserDto`, whose id field is `Id` on the
    // Java record; `toUserDto` already tolerates every spelling of it. Falling
    // back to the id we just wrote to keeps a response that omits it from
    // blanking the session's user id.
    const saved = toUserDto(JSON.parse(body) as AuthResponse)
    return { ok: true, user: { ...saved, id: saved.id || userId } }
  } catch (err) {
    console.error('updateUser error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

// ─── NFL Players (full data — from getAllActive endpoints) ────────────────────

export interface NflPlayer {
  playerId: string
  teamKey: string
  number: number
  firstName: string
  lastName: string
  fullName: string
  position: string
  posCategory: string
  active: boolean
  status: string
  height: string
  weight: number
  birthdate: string
  experience: number
  headshotUrl: string
  /** Latest `nfl_player_injuries` status (e.g. "Questionable"); null when the player isn't on the injury report. */
  injuryStatus: string | null
}

// ─── NFL Player Summary (from search / findById / team roster endpoints) ─────

export interface NflPlayerSummary {
  id: string
  name: string
  position: string
  avgFantasyPoints: number | null
  totalFantasyPoints: number | null
  projectedPoints: number | null
  previousWeekPoints: number | null
  /** Latest `nfl_player_injuries` status (e.g. "Questionable"); null when the player isn't on the injury report. */
  injuryStatus: string | null
}

// ─── NFL Teams ────────────────────────────────────────────────────────────────

export interface NflTeam {
  teamKey: string
  teamId: number
  city: string
  nickname: string
  fullName: string
  conference: string
  division: string
  byeWeek: number
  headCoach: string
  offCoord: string
  defCoord: string
  stCoord: string
  offScheme: string
  defScheme: string
  color1: string
  color2: string
  color3: string | null
  color4: string | null
  logoUrl: string
}

// ─── Weekly Stats ─────────────────────────────────────────────────────────────

export interface NflWeeklyLeader {
  player_id: string
  fullName: string
  position: string
  team: string
  fantasyPoints: number
  avgFantasyPoints: number
  totalFantasyPoints: number
  prevWeekPoints: number
  headshotUrl: string | null
}

// ─── Weekly points trend ──────────────────────────────────────────────────────

/**
 * One regular-season week of a player's fantasy scoring — the unit of a trend
 * series. Mirrors the Java `NflPlayerPointsTrendDto`.
 *
 * Both point columns are nullable: a week can have a row (so the player was on
 * the roster) with no scoring line behind it. `week` is always present, which is
 * what lets a gap be drawn as a gap rather than silently closed up.
 */
export interface NflWeeklyPoints {
  season: number
  week: number
  opponentTeam: string | null
  fantasyPoints: number | null
  fantasyPointsPpr: number | null
}

// ─── Live Ticker ──────────────────────────────────────────────────────────────

/**
 * One NFL game's live scoreboard state (`nfl_scoreboard`, kept fresh by the
 * live-stats pipeline on game days — see LIVE_TICKER_DESIGN.md). Field names
 * mirror the Java `NflScoresDto`'s JSON keys exactly.
 */
export interface LiveGame {
  gameid: number
  season: number
  week: number
  game_datetime: string
  game_state: 'pre' | 'in' | 'post'
  game_status: string
  period: number
  gameclock: string
  home_team: string
  home_score: number
  away_team: string
  away_score: number
}

/** A player's live fantasy point total for one week (`NflPlayerLivePointsDto`). */
export interface NflPlayerLivePoints {
  playerId: string
  fantasyPointsPpr: number | null
}

/**
 * A defense's live fantasy D/ST line for one week (`NflDefenseFantasyStatsDto`)
 * — only the fields the ticker needs; the full line has more (see `/defenses`).
 */
export interface NflDefenseFantasyStats {
  teamAbbr: string
  fantasyPointsPpr: number | null
}

// ─── Season Stats ─────────────────────────────────────────────────────────────

/**
 * A player's full season line. Mirrors the Java `NflPlayerSeasonStatsDto` — the
 * `BigDecimal` columns there arrive as JSON numbers, and any of them can be
 * `null` because the underlying table leaves the derived rate/share columns
 * empty for players who never touched the ball.
 *
 * There is exactly one row per player per season, so this resolves to a single
 * object rather than a list.
 */
export interface NflPlayerSeasonStats {
  playerId: string
  team: string
  season: number
  games: number

  // Passing
  completions: number
  attempts: number
  passingYards: number
  passingTds: number
  passingInterceptions: number
  sacksSuffered: number
  sackYardsLost: number
  sackFumbles: number
  sackFumblesLost: number
  passingAirYards: number
  passingYardsAfterCatch: number
  passingFirstDowns: number
  passingEpa: number | null
  passing2ptConversions: number
  pacr: number | null
  dakota: number | null

  // Rushing
  carries: number
  rushingYards: number
  rushingTds: number
  rushingFumbles: number
  rushingFumblesLost: number
  rushingFirstDowns: number
  rushingEpa: number | null
  rushing2ptConversions: number

  // Receiving
  receptions: number
  targets: number
  receivingYards: number
  receivingTds: number
  receivingFumbles: number
  receivingFumblesLost: number
  receivingAirYards: number
  receivingYardsAfterCatch: number
  receivingFirstDowns: number
  receivingEpa: number | null
  receiving2ptConversions: number
  racr: number | null
  wopr: number | null

  // Fantasy & shares
  specialTeamsTds: number
  fantasyPoints: number | null
  fantasyPointsPpr: number | null
  targetShare: number | null
  airYardsShare: number | null
  yacShare: number | null
  receivingYardsShare: number | null
  receivingTdsShare: number | null
  receivingFirstDownShare: number | null
  dom: number | null
  fantasyPprShare: number | null
}

// ─── Fantasy Leagues ──────────────────────────────────────────────────────────

/** Starter slot counts and bench size, from `leagueRules.roster` (the backend's `RosterConfig`). */
export interface RosterConfig {
  qb: number
  rb: number
  wr: number
  te: number
  flex: number // RB/WR/TE
  superflex: number // QB/RB/WR/TE
  k: number
  def: number
  maxRosterSize: number
  benchSize: number
}

export interface FantasyLeague {
  leagueId: number
  externalId: number | null
  provider: string | null // e.g. 'sleeper'; 'SOB' for natively-created leagues
  /** Null for an imported league — those have no commissioner on this side. */
  commissionerId: string | null
  season: number
  leagueName: string
  rosterSize: number
  numTeams: number
  /** The week this league is currently on, per its provider sync; null if never synced. */
  currentWeek: number | null
  leagueRules: unknown | null // `{ roster?: RosterConfig, ... }`; `{}` for an import that predates slot layouts
  draftId: number | null
  createdAt: string | null
  updatedAt: string | null
}

// ─── League ruleset ───────────────────────────────────────────────────────────
// Mirrors the Java `RulesetV1` / `RosterConfig` / `ScoringConfig` records, which
// are what gets serialized into a natively-created league's `leagueRules` column.
// Provider-imported leagues store a different shape there, so validate the blob
// with `parseRulesetV1` (src/lib/leagueRules.ts) before treating it as this type.

export interface ScoringConfig {
  passingYardsPerPoint: number
  receptionPoints: number
}

export interface RosterConfig {
  qb: number
  rb: number
  wr: number
  te: number
  flex: number
  /** 0 in a standard league, 1 in a superflex league. */
  superflex: number
  k: number
  def: number
  maxRosterSize: number
}

export interface RulesetV1 {
  schemaVersion: number
  scoring: ScoringConfig
  roster: RosterConfig
}

// ─── League ruleset enums ─────────────────────────────────────────────────────
// These mirror the Java enums in fantasy.ruleset.enums — the backend deserializes
// them by exact name, so the string values must stay identical.

export type Visibility = 'PUBLIC' | 'PRIVATE'
export type JoinPolicy = 'OPEN' | 'COMMISSIONER_INVITE'
export type RosterPreset = 'STANDARD' | 'SUPERFLEX'
export type ScoringPreset = 'STANDARD' | 'HALF_PPR' | 'FULL_PPR'

/**
 * Body for POST /fantasy/leagues/create — mirrors the Java `CreateLeagueDto`
 * record. Every field is required: the backend annotates them @NotBlank/@NotNull,
 * and it derives the ruleset (and therefore the max roster size) from the two
 * presets, so there is no roster-size field to send.
 *
 * Note the plural `commissionerTeamNames` — that is the actual record component
 * name, and Jackson matches on it exactly.
 */
export interface CreateLeagueRequest {
  leagueName: string
  season: number
  numTeams: number
  commissionerTeamNames: string
  visibility: Visibility
  joinPolicy: JoinPolicy
  rosterPreset: RosterPreset
  scoringPreset: ScoringPreset
}

/**
 * Outcome of a league-creation attempt. Unlike the read helpers in this file,
 * which collapse failures to `null`/`[]`, a form submit needs to tell the user
 * *why* it failed — so this carries the reason instead of swallowing it.
 */
export type CreateLeagueResult =
  | { ok: true; league: FantasyLeague }
  | { ok: false; error: string }

// ─── Fantasy Teams ────────────────────────────────────────────────────────────

export interface FantasyTeamInfo {
  userTeamId: string
  userId: string
  leagueId: number
  totPoints: number
  wins: number
  losses: number
  teamName: string
  ownerName: string
  createdAt: string | null
  updatedAt: string | null
}

// ─── Fantasy Rosters ──────────────────────────────────────────────────────────

export interface FantasyRosterEntry {
  id: number
  rosterId: string
  playerId: string | null
  defId: string | null
  isStarter: boolean
  createdAt: string | null
  updatedAt: string | null
  teamAbbr: string | null
  logoUrl: string | null
}

// ─── Player endpoints ─────────────────────────────────────────────────────────

/**
 * GET /players/{playerId}?week= — returns NflPlayerSummary (stats) or null.
 * `week` pins `projectedPoints` to that week (e.g. a league's `currentWeek`), so it agrees with
 * a matchup total computed for the same week; omit for the latest week with projections loaded.
 */
export async function getPlayerById(
  playerId: string,
  week?: number,
): Promise<NflPlayerSummary | null> {
  try {
    const query = week != null ? `?week=${week}` : ''
    const res = await apiFetch(`/players/${playerId}${query}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getPlayerById error:', err)
    return null
  }
}

/** GET /players?name= — returns summary list (fantasy stats, no headshot) */
export async function searchPlayersByName(
  name: string,
): Promise<Array<NflPlayerSummary>> {
  try {
    const res = await apiFetch(`/players?name=${encodeURIComponent(name)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('searchPlayersByName error:', err)
    return []
  }
}

/** GET /players/getAllActive — returns all active players with full data */
export async function getAllActivePlayers(): Promise<Array<NflPlayer>> {
  try {
    const res = await apiFetch(`/players/getAllActive`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getAllActivePlayers error:', err)
    return []
  }
}

/** GET /players/getAllActive/{position}/all — all active players for a position */
export async function getActivePlayersByPositionAll(
  position: string,
): Promise<Array<NflPlayer>> {
  try {
    const res = await apiFetch(
      `/players/getAllActive/${position.toUpperCase()}/all`,
    )
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getActivePlayersByPositionAll error:', err)
    return []
  }
}

/** GET /players/getAllActive/{position}?page=&size= — paginated active players for a position */
export async function getActivePlayersByPositionPaged(
  position: string,
  page = 0,
  size = 25,
): Promise<Array<NflPlayer>> {
  try {
    const res = await apiFetch(
      `/players/getAllActive/${position.toUpperCase()}?page=${page}&size=${size}`,
    )
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getActivePlayersByPositionPaged error:', err)
    return []
  }
}

/** A team defense — what `fantasy_rosters.def_id` points at. */
export interface NflDefense {
  defId: string
  teamAbbr: string
  teamName: string
}

/** GET /defenses — every team defense */
export async function getDefenses(): Promise<Array<NflDefense>> {
  try {
    const res = await apiFetch('/defenses')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getDefenses error:', err)
    return []
  }
}

/**
 * One player's (or defense's) current regular-season line, PPR with kickers
 * computed — the same numbers `NflPlayerSummary` carries from search. Exactly
 * one id is set; a defense has no projection.
 */
export interface SeasonFantasySummary {
  playerId: string | null
  defId: string | null
  avgFantasyPoints: number | null
  totalFantasyPoints: number | null
  projectedPoints: number | null
  previousWeekPoints: number | null
}

/** GET /stats/season/fantasySummaries — every fantasy-position player's and defense's line */
export async function getSeasonFantasySummaries(): Promise<
  Array<SeasonFantasySummary>
> {
  try {
    const res = await apiFetch('/stats/season/fantasySummaries')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getSeasonFantasySummaries error:', err)
    return []
  }
}

// ─── Team endpoints ───────────────────────────────────────────────────────────

export async function getTeamByKey(teamKey: string): Promise<NflTeam | null> {
  try {
    const res = await apiFetch(`/teams/${teamKey.toUpperCase()}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getTeamByKey error:', err)
    return null
  }
}

/** GET /teams/{teamKey}/roster — player summaries with season stats for a team */
export async function getTeamRoster(
  teamKey: string,
): Promise<Array<NflPlayerSummary>> {
  try {
    const res = await apiFetch(`/teams/${teamKey.toUpperCase()}/roster`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getTeamRoster error:', err)
    return []
  }
}

/** GET /teams/{teamKey}/{position} — player summaries filtered by position */
export async function getTeamPositionRoster(
  teamKey: string,
  position: string,
): Promise<Array<NflPlayerSummary>> {
  try {
    const res = await apiFetch(
      `/teams/${teamKey.toUpperCase()}/${position.toUpperCase()}`,
    )
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getTeamPositionRoster error:', err)
    return []
  }
}

// ─── Stats endpoints ──────────────────────────────────────────────────────────

/** GET /stats/weekly/{week}/top_five — top 5 fantasy performers for a given week (2024 season) */
export async function getWeeklyTopFive(
  week: number,
): Promise<Array<NflWeeklyLeader>> {
  try {
    const res = await apiFetch(`/stats/weekly/${week}/top_five`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getWeeklyTopFive error:', err)
    return []
  }
}

/**
 * GET /stats/{season}/playerStats/{playerId} — one player's full season line.
 *
 * Returns `null` on a 404, which is the ordinary case rather than an error: a
 * season that hasn't been played yet (or a player who didn't appear in it) has
 * no row, so callers should fall back to an earlier season instead of treating
 * this as a failure.
 */
export async function getPlayerSeasonStats(
  playerId: string,
  season: number,
): Promise<NflPlayerSeasonStats | null> {
  try {
    const res = await apiFetch(`/stats/${season}/playerStats/${playerId}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getPlayerSeasonStats error:', err)
    return null
  }
}

/**
 * GET /stats/weekly/trend/{playerId} — every regular-season week of a player's
 * fantasy scoring, oldest week first.
 *
 * The season is whichever is latest in the weekly table, chosen server-side, so
 * the series matches the avg/total that `/players/{id}` reports. A player with no
 * weekly rows comes back as a 204, which is an ordinary answer (a rookie, or a
 * defense, which has no player row at all) rather than a failure.
 */
export async function getPlayerPointsTrend(
  playerId: string,
): Promise<Array<NflWeeklyPoints>> {
  try {
    const res = await apiFetch(`/stats/weekly/trend/${playerId}`)
    if (res.status === 204 || res.status === 404) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getPlayerPointsTrend error:', err)
    return []
  }
}

// ─── Live Ticker endpoints ────────────────────────────────────────────────────

/** GET /nfl/scoreboard/today — today's games, plus any still in progress. */
export async function getLiveGamesToday(): Promise<Array<LiveGame>> {
  try {
    const res = await apiFetch('/nfl/scoreboard/today')
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getLiveGamesToday error:', err)
    return []
  }
}

/** GET /stats/weekly/{season}/{week}/live-points — every player's live fantasy point total that week. */
export async function getLivePlayerPoints(
  season: number,
  week: number,
): Promise<Array<NflPlayerLivePoints>> {
  try {
    const res = await apiFetch(`/stats/weekly/${season}/${week}/live-points`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getLivePlayerPoints error:', err)
    return []
  }
}

/** GET /defenses/fantasy/{season}/{week} — every defense's live fantasy D/ST line that week. */
export async function getLiveDefensePoints(
  season: number,
  week: number,
): Promise<Array<NflDefenseFantasyStats>> {
  try {
    const res = await apiFetch(`/defenses/fantasy/${season}/${week}`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getLiveDefensePoints error:', err)
    return []
  }
}

// ─── Fantasy League endpoints ─────────────────────────────────────────────────

/** GET /fantasy/leagues/{leagueId} */
export async function getFantasyLeagueById(
  leagueId: number,
): Promise<FantasyLeague | null> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyLeagueById error:', err)
    return null
  }
}

/**
 * POST /fantasy/leagues/create — creates a league with the caller as commissioner.
 *
 * The commissioner is taken from the JWT on the server side (`@AuthenticationPrincipal`),
 * not from the body, so this must go through `apiFetch` to attach the bearer token.
 */
export async function createLeague(
  request: CreateLeagueRequest,
): Promise<CreateLeagueResult> {
  try {
    const res = await apiFetch('/fantasy/leagues/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 400) {
      return {
        ok: false,
        error:
          'Some league settings were rejected by the server. Please review and try again.',
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not create the league (server returned ${res.status}).`,
      }
    }

    return { ok: true, league: (await res.json()) as FantasyLeague }
  } catch (err) {
    console.error('createLeague error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

// ─── Fantasy League Invites ───────────────────────────────────────────────────
// Commissioner-to-existing-user invites by email. Sending/listing/revoking is
// the commissioner's side (scoped under the league); accepting/declining is the
// invitee's own side (scoped under the caller, not the league) — mirrors the
// Java `LeagueInviteController`.

export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED'

/** An invite as the league's commissioner sees it — mirrors the Java `LeagueInviteDto`. */
export interface LeagueInvite {
  inviteId: string
  leagueId: number
  invitedUserId: string
  invitedUsername: string
  invitedBy: string
  status: InviteStatus
  createdAt: string
  respondedAt: string | null
}

/** A pending invite as the invited user sees it — mirrors the Java `PendingInviteDto`. */
export interface PendingInvite {
  inviteId: string
  leagueId: number
  leagueName: string
  invitedByUsername: string
  createdAt: string
}

export type SendInviteResult =
  | { ok: true; invite: LeagueInvite }
  | { ok: false; error: string }

/**
 * POST /fantasy/leagues/{leagueId}/invites — commissioner (or ADMIN) invites an
 * existing account by email. The invitee doesn't get an email; they see it via
 * `getMyPendingInvites`.
 */
export async function sendLeagueInvite(
  leagueId: number,
  email: string,
): Promise<SendInviteResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 404) {
      return { ok: false, error: 'No account was found with that email.' }
    }
    if (res.status === 400) {
      return {
        ok: false,
        error: "That doesn't look like a valid email, or it's your own.",
      }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error:
          "That manager can't be invited right now — they may already be in the league or already invited, the league may be full, or the draft has started.",
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Invite failed (server returned ${res.status}).`,
      }
    }

    return { ok: true, invite: (await res.json()) as LeagueInvite }
  } catch (err) {
    console.error('sendLeagueInvite error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

/** GET /fantasy/leagues/{leagueId}/invites — commissioner (or ADMIN) lists every invite for the league. */
export async function getLeagueInvites(
  leagueId: number,
): Promise<Array<LeagueInvite>> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/invites`)
    if (!res.ok) return []
    return (await res.json()) as Array<LeagueInvite>
  } catch (err) {
    console.error('getLeagueInvites error:', err)
    return []
  }
}

export type RevokeInviteResult = { ok: true } | { ok: false; error: string }

/** DELETE /fantasy/leagues/{leagueId}/invites/{inviteId} — commissioner (or ADMIN) revokes a pending invite. */
export async function revokeLeagueInvite(
  leagueId: number,
  inviteId: string,
): Promise<RevokeInviteResult> {
  try {
    const res = await apiFetch(
      `/fantasy/leagues/${leagueId}/invites/${inviteId}`,
      { method: 'DELETE' },
    )

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 409) {
      return { ok: false, error: 'That invite was already responded to.' }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not revoke the invite (server returned ${res.status}).`,
      }
    }
    return { ok: true }
  } catch (err) {
    console.error('revokeLeagueInvite error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

/** GET /fantasy/invites — the caller's own pending invites, newest first. */
export async function getMyPendingInvites(): Promise<Array<PendingInvite>> {
  try {
    const res = await apiFetch('/fantasy/invites')
    if (!res.ok) return []
    return (await res.json()) as Array<PendingInvite>
  } catch (err) {
    console.error('getMyPendingInvites error:', err)
    return []
  }
}

export type AcceptInviteResult =
  | { ok: true; team: FantasyTeamInfo }
  | { ok: false; error: string }

/**
 * POST /fantasy/invites/{inviteId}/accept — the invited user joins the league
 * with a team of the given name.
 */
export async function acceptLeagueInvite(
  inviteId: string,
  teamName: string,
): Promise<AcceptInviteResult> {
  try {
    const res = await apiFetch(`/fantasy/invites/${inviteId}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamName }),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 404) {
      return { ok: false, error: 'That invite is no longer available.' }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error:
          'That invite is no longer pending, or the league has since filled up.',
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not accept the invite (server returned ${res.status}).`,
      }
    }

    return { ok: true, team: (await res.json()) as FantasyTeamInfo }
  } catch (err) {
    console.error('acceptLeagueInvite error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

export type DeclineInviteResult = { ok: true } | { ok: false; error: string }

/** POST /fantasy/invites/{inviteId}/decline — the invited user turns the invite down. */
export async function declineLeagueInvite(
  inviteId: string,
): Promise<DeclineInviteResult> {
  try {
    const res = await apiFetch(`/fantasy/invites/${inviteId}/decline`, {
      method: 'POST',
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 404) {
      return { ok: false, error: 'That invite is no longer available.' }
    }
    if (res.status === 409) {
      return { ok: false, error: 'That invite is no longer pending.' }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not decline the invite (server returned ${res.status}).`,
      }
    }
    return { ok: true }
  } catch (err) {
    console.error('declineLeagueInvite error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

// ─── Fantasy League Join Codes ────────────────────────────────────────────────
// A commissioner-shareable code that lets anyone holding it join the league
// immediately — no per-invitee approval step, unlike the email invites above.

export type CreateJoinCodeResult =
  | { ok: true; joinCode: string }
  | { ok: false; error: string }

/** POST /fantasy/leagues/{leagueId}/join-code — commissioner (or ADMIN) generates or rotates the code. */
export async function createLeagueJoinCode(
  leagueId: number,
): Promise<CreateJoinCodeResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/join-code`, {
      method: 'POST',
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 409) {
      return { ok: false, error: "Imported leagues can't use an invite code." }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not create an invite code (server returned ${res.status}).`,
      }
    }

    const body = (await res.json()) as { joinCode: string }
    return { ok: true, joinCode: body.joinCode }
  } catch (err) {
    console.error('createLeagueJoinCode error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

/** GET /fantasy/leagues/{leagueId}/join-code — commissioner (or ADMIN) views the current code, or null if none is set. */
export async function getLeagueJoinCode(
  leagueId: number,
): Promise<string | null> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/join-code`)
    if (!res.ok) return null
    const body = (await res.json()) as { joinCode: string | null }
    return body.joinCode
  } catch (err) {
    console.error('getLeagueJoinCode error:', err)
    return null
  }
}

export type ClearJoinCodeResult = { ok: true } | { ok: false; error: string }

/** DELETE /fantasy/leagues/{leagueId}/join-code — commissioner (or ADMIN) disables the invite code. */
export async function clearLeagueJoinCode(
  leagueId: number,
): Promise<ClearJoinCodeResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/join-code`, {
      method: 'DELETE',
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not disable the invite code (server returned ${res.status}).`,
      }
    }
    return { ok: true }
  } catch (err) {
    console.error('clearLeagueJoinCode error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

export type JoinLeagueResult =
  | { ok: true; team: FantasyTeamInfo }
  | { ok: false; error: string }

/**
 * POST /fantasy/leagues/join — joins the league for this invite code immediately,
 * creating a team with the given name. No commissioner approval step.
 */
export async function joinLeagueByCode(
  code: string,
  teamName: string,
): Promise<JoinLeagueResult> {
  try {
    const res = await apiFetch('/fantasy/leagues/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, teamName }),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (res.status === 404) {
      return { ok: false, error: "That invite code doesn't match any league." }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error:
          "You can't join that league right now — you may already be a member, it may be full, or the draft has started.",
      }
    }
    if (res.status === 400) {
      return { ok: false, error: 'Enter an invite code and a team name.' }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not join the league (server returned ${res.status}).`,
      }
    }

    return { ok: true, team: (await res.json()) as FantasyTeamInfo }
  } catch (err) {
    console.error('joinLeagueByCode error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

// ─── Fantasy Team endpoints ───────────────────────────────────────────────────

/** GET /fantasy/teams/{userTeamId} */
export async function getFantasyTeamById(
  userTeamId: string,
): Promise<FantasyTeamInfo | null> {
  try {
    const res = await apiFetch(`/fantasy/teams/${userTeamId}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyTeamById error:', err)
    return null
  }
}

/** GET /fantasy/teams?userId={userId} */
export async function getFantasyTeamsByUser(
  userId: string,
): Promise<Array<FantasyTeamInfo>> {
  try {
    const res = await apiFetch(`/fantasy/teams?userId=${userId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyTeamsByUser error:', err)
    return []
  }
}

/** GET /fantasy/teams?leagueId={leagueId} — every team in the league, in standings order */
export async function getFantasyTeamsByLeague(
  leagueId: number,
): Promise<Array<FantasyTeamInfo>> {
  try {
    const res = await apiFetch(`/fantasy/teams?leagueId=${leagueId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyTeamsByLeague error:', err)
    return []
  }
}

// ─── Fantasy Season ───────────────────────────────────────────────────────────

/**
 * One game of a league week; result is P, H, A or T. Native leagues have points once the week is
 * settled; imported leagues have live points during games and projected totals (our projections,
 * summed over each team's starters). awayTeamId is null on an imported league's bye.
 */
export interface FantasyMatchup {
  matchupId: number
  homeTeamId: string
  homeTeamName: string
  awayTeamId: string | null
  awayTeamName: string | null
  homePoints: number | null
  awayPoints: number | null
  homeProjected: number | null
  awayProjected: number | null
  result: 'P' | 'H' | 'A' | 'T'
  settledAt: string | null
}

export interface FantasyMatchups {
  leagueId: number
  week: number | null
  matchups: Array<FantasyMatchup>
}

/**
 * GET /fantasy/leagues/{leagueId}/matchups?week= — one week's games (default: the league's current
 * week). A week outside the schedule (400) comes back with no games; an unknown league (404) as null.
 */
export async function getLeagueMatchups(
  leagueId: number,
  week?: number,
): Promise<FantasyMatchups | null> {
  try {
    const query = week != null ? `?week=${week}` : ''
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/matchups${query}`)
    if (res.status === 404) return null
    if (res.status === 400)
      return { leagueId, week: week ?? null, matchups: [] }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getLeagueMatchups error:', err)
    return null
  }
}

// ─── Fantasy Trades (native leagues only) ─────────────────────────────────────

export type TradeStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'REVERSED'
  | 'EXPIRED'

/** One player or defense in a trade, and the team that gives it up. */
export interface TradeItem {
  fromTeamId: string
  playerId: string | null
  defId: string | null
  name: string
  position: string
}

export interface Trade {
  tradeId: string
  leagueId: number
  proposerTeamId: string
  proposerTeamName: string
  recipientTeamId: string
  recipientTeamName: string
  status: TradeStatus
  message: string | null
  createdAt: string
  respondedAt: string | null
  reversedAt: string | null
  items: Array<TradeItem>
}

/** GET /fantasy/leagues/{leagueId}/trades?status=&size= — newest first */
export async function getLeagueTrades(
  leagueId: number,
  status?: TradeStatus,
  size = 25,
): Promise<Array<Trade>> {
  const params = new URLSearchParams({ size: String(size) })
  if (status) params.set('status', status)
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/trades?${params}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getLeagueTrades error:', err)
    return []
  }
}

/** Players and/or defenses on one side of a trade. */
export interface TradeAssets {
  playerIds: Array<string>
  defIds: Array<string>
}

/** Body for POST /fantasy/leagues/{leagueId}/trades — give is the caller's team's assets, receive is what it asks for. */
export interface ProposeTradeRequest {
  recipientTeamId: string
  give: TradeAssets
  receive: TradeAssets
  message?: string
}

export type ProposeTradeResult =
  | { ok: true; trade: Trade }
  | { ok: false; error: string }

export type TradeActionResult =
  | { ok: true; trade: Trade }
  | { ok: false; error: string }

/**
 * POST /fantasy/leagues/{leagueId}/trades — offers a trade from the caller's team in this league.
 * 400 a bad offer, 403 no team in the league, 404 no league/recipient, 409 imported league, draft
 * in progress, or a locked (already-started) player/defense.
 */
export async function proposeTrade(
  leagueId: number,
  request: ProposeTradeRequest,
): Promise<ProposeTradeResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/trades`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })

    if (res.status === 401) {
      return { ok: false, error: 'Your session has expired. Please sign in again.' }
    }
    if (res.status === 403) {
      return { ok: false, error: "You don't have a team in this league, so you can't propose a trade." }
    }
    if (res.status === 400) {
      return {
        ok: false,
        error: "That trade isn't valid — each side needs at least one player or defense, with no duplicates, and everything offered has to really be on that team's roster.",
      }
    }
    if (res.status === 404) {
      return { ok: false, error: 'That team or league could not be found.' }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error: "This trade can't be sent right now — the league may be imported, mid-draft, or include a player whose game has already started this week.",
      }
    }
    if (!res.ok) {
      return { ok: false, error: `Could not send the trade (server returned ${res.status}).` }
    }

    return { ok: true, trade: (await res.json()) as Trade }
  } catch (err) {
    console.error('proposeTrade error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

/** Shared by accept/decline/cancel — each is a bare POST on one trade. */
async function postTradeAction(
  tradeId: string,
  action: 'accept' | 'decline' | 'cancel',
): Promise<TradeActionResult> {
  try {
    const res = await apiFetch(`/fantasy/trades/${tradeId}/${action}`, { method: 'POST' })

    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: "You're not allowed to do that on this trade." }
    }
    if (res.status === 404) {
      return { ok: false, error: 'This trade could not be found.' }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error: 'This trade is no longer pending — it may have already been responded to or expired.',
      }
    }
    if (!res.ok) {
      return { ok: false, error: `Could not update the trade (server returned ${res.status}).` }
    }

    return { ok: true, trade: (await res.json()) as Trade }
  } catch (err) {
    console.error(`${action}Trade error:`, err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

/** POST /fantasy/trades/{tradeId}/accept — the receiving team's owner accepts; the players move immediately. */
export const acceptTrade = (tradeId: string): Promise<TradeActionResult> => postTradeAction(tradeId, 'accept')

/** POST /fantasy/trades/{tradeId}/decline — the receiving team's owner turns the offer down. */
export const declineTrade = (tradeId: string): Promise<TradeActionResult> => postTradeAction(tradeId, 'decline')

/** POST /fantasy/trades/{tradeId}/cancel — the proposing team's owner withdraws a pending offer. */
export const cancelTrade = (tradeId: string): Promise<TradeActionResult> => postTradeAction(tradeId, 'cancel')

// ─── Draft ────────────────────────────────────────────────────────────────────
// A native league (provider 'SOB') has at most one draft. Setup (create, set the
// order, start) is for the commissioner; any league member can watch and, once
// it's their team's turn, make a pick. Mirrors the Java DraftController/DTOs 1:1.

export type DraftType = 'SNAKE' | 'LINEAR'
export type DraftStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'

export interface Draft {
  draftId: number
  leagueId: number
  draftType: DraftType
  status: DraftStatus
  rounds: number
  /** Informational only — nothing starts the draft automatically. */
  scheduledAt: string | null
  createdAt: string | null
  startedAt: string | null
  completedAt: string | null
}

export interface DraftOrderEntry {
  slot: number
  teamId: string
  teamName: string
  ownerName: string
}

/** One pick of the draft. playerId/defId/name/position/pickedBy/pickedAt are null until it's made. */
export interface DraftPick {
  pickNo: number
  round: number
  slot: number
  teamId: string
  teamName: string
  playerId: string | null
  defId: string | null
  name: string | null
  position: string | null
  pickedBy: string | null
  pickedAt: string | null
}

export interface DraftState {
  draft: Draft
  order: Array<DraftOrderEntry>
  /** The pick on the clock; null before the draft starts and after it completes. */
  currentPick: DraftPick | null
  picks: Array<DraftPick>
}

/** A still-available player or defense. lastSeasonPoints is null for rookies and for defenses. */
export interface AvailableDraftPlayer {
  playerId: string | null
  defId: string | null
  name: string
  position: string
  team: string
  lastSeasonPoints: number | null
  /** Always null for a defense, which has no injury report. */
  injuryStatus: string | null
}

/** GET /fantasy/leagues/{leagueId}/draft — null if the league has no draft yet (or it can't be loaded). */
export async function getDraftState(leagueId: number): Promise<DraftState | null> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getDraftState error:', err)
    return null
  }
}

/**
 * GET /fantasy/leagues/{leagueId}/draft/available?position=&page=&size= — players and defenses
 * still available, best first by last season's points. position is QB/RB/WR/TE/K/DEF, or omit for all.
 */
export async function getAvailableDraftPlayers(
  leagueId: number,
  position?: string,
  page = 0,
  size = 25,
): Promise<Array<AvailableDraftPlayer>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (position) params.set('position', position)
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft/available?${params}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getAvailableDraftPlayers error:', err)
    return []
  }
}

export type DraftActionResult = { ok: true; draft: Draft } | { ok: false; error: string }

/**
 * POST /fantasy/leagues/{leagueId}/draft — the commissioner creates the league's draft (SNAKE or
 * LINEAR), one round per roster spot. 403 not the commissioner, 404 no league, 409 imported league
 * or a draft already exists.
 */
export async function createDraft(
  leagueId: number,
  request: { draftType: DraftType; scheduledAt?: string },
): Promise<DraftActionResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'Only the commissioner can set up this draft.' }
    }
    if (res.status === 404) {
      return { ok: false, error: 'That league could not be found.' }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error: 'This league already has a draft, or is drafted on its original provider instead.',
      }
    }
    if (!res.ok) {
      return { ok: false, error: `Could not create the draft (server returned ${res.status}).` }
    }
    return { ok: true, draft: (await res.json()) as Draft }
  } catch (err) {
    console.error('createDraft error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

export type DraftVoidResult = { ok: true } | { ok: false; error: string }

/** DELETE /fantasy/leagues/{leagueId}/draft — removes a draft that hasn't started yet. */
export async function deleteDraft(leagueId: number): Promise<DraftVoidResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft`, { method: 'DELETE' })
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'Only the commissioner can delete this draft.' }
    }
    if (res.status === 404) {
      return { ok: false, error: 'This draft could not be found.' }
    }
    if (res.status === 409) {
      return { ok: false, error: 'This draft has already started and can no longer be deleted.' }
    }
    if (!res.ok && res.status !== 204) {
      return { ok: false, error: `Could not delete the draft (server returned ${res.status}).` }
    }
    return { ok: true }
  } catch (err) {
    console.error('deleteDraft error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

export type DraftOrderResult = { ok: true; order: Array<DraftOrderEntry> } | { ok: false; error: string }

async function handleDraftOrderResponse(res: Response): Promise<DraftOrderResult> {
  if (res.status === 401 || res.status === 403) {
    return { ok: false, error: 'Only the commissioner can set the draft order.' }
  }
  if (res.status === 400) {
    return { ok: false, error: "That order doesn't match the league's current teams." }
  }
  if (res.status === 404) {
    return { ok: false, error: 'This draft could not be found.' }
  }
  if (res.status === 409) {
    return { ok: false, error: 'The draft order can only be changed before the draft starts.' }
  }
  if (!res.ok) {
    return { ok: false, error: `Could not set the draft order (server returned ${res.status}).` }
  }
  return { ok: true, order: (await res.json()) as Array<DraftOrderEntry> }
}

/** PUT /fantasy/leagues/{leagueId}/draft/order — sets the first-round pick order from every team id. */
export async function setDraftOrder(leagueId: number, teamIds: Array<string>): Promise<DraftOrderResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft/order`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamIds }),
    })
    return handleDraftOrderResponse(res)
  } catch (err) {
    console.error('setDraftOrder error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

/** POST /fantasy/leagues/{leagueId}/draft/order/randomize — sets a random first-round order. */
export async function randomizeDraftOrder(leagueId: number): Promise<DraftOrderResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft/order/randomize`, { method: 'POST' })
    return handleDraftOrderResponse(res)
  } catch (err) {
    console.error('randomizeDraftOrder error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

/**
 * POST /fantasy/leagues/{leagueId}/draft/start — the commissioner starts the draft: creates every
 * pick and puts the first team on the clock. 409 if the league isn't full/even or the order isn't set.
 */
export async function startDraft(leagueId: number): Promise<DraftActionResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft/start`, { method: 'POST' })
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'Only the commissioner can start this draft.' }
    }
    if (res.status === 404) {
      return { ok: false, error: 'This draft could not be found.' }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error:
          'The draft could not be started — the league needs a full, even number of teams and a pick order set for all of them.',
      }
    }
    if (!res.ok) {
      return { ok: false, error: `Could not start the draft (server returned ${res.status}).` }
    }
    return { ok: true, draft: (await res.json()) as Draft }
  } catch (err) {
    console.error('startDraft error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

export type MakeDraftPickResult = { ok: true; pick: DraftPick } | { ok: false; error: string }

/**
 * POST /fantasy/leagues/{leagueId}/draft/picks — makes the pick on the clock. Send exactly one of
 * playerId or defId. 403 if it isn't your pick (the commissioner may pick for a stalled team).
 */
export async function makeDraftPick(
  leagueId: number,
  request: { playerId?: string; defId?: string },
): Promise<MakeDraftPickResult> {
  try {
    const res = await apiFetch(`/fantasy/leagues/${leagueId}/draft/picks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: "It's not your pick right now." }
    }
    if (res.status === 400) {
      return { ok: false, error: "That player isn't draftable." }
    }
    if (res.status === 404) {
      return { ok: false, error: 'That player or defense could not be found.' }
    }
    if (res.status === 409) {
      return { ok: false, error: 'That player has already been drafted, or the draft is no longer in progress.' }
    }
    if (!res.ok) {
      return { ok: false, error: `Could not make the pick (server returned ${res.status}).` }
    }
    return { ok: true, pick: (await res.json()) as DraftPick }
  } catch (err) {
    console.error('makeDraftPick error:', err)
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
  }
}

// ─── Fantasy Roster endpoints ─────────────────────────────────────────────────

/** GET /fantasy/rosters/{id} */
export async function getFantasyRosterEntryById(
  id: number,
): Promise<FantasyRosterEntry | null> {
  try {
    const res = await apiFetch(`/fantasy/rosters/${id}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyRosterEntryById error:', err)
    return null
  }
}

/** GET /fantasy/rosters?rosterId={rosterId} — all entries for a fantasy team */
export async function getFantasyRosterByTeam(
  rosterId: string,
): Promise<Array<FantasyRosterEntry>> {
  try {
    const res = await apiFetch(`/fantasy/rosters?rosterId=${rosterId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyRosterByTeam error:', err)
    return []
  }
}

/** A player or defense on some team's roster; exactly one id is set. */
export interface RosteredAsset {
  playerId: string | null
  defId: string | null
  rosterId: string
}

/**
 * GET /fantasy/rosters?leagueId={leagueId} — everything rostered by any team in the
 * league; anyone not in it is a free agent. Null when it couldn't be loaded.
 */
export async function getLeagueRosteredAssets(
  leagueId: number,
): Promise<Array<RosteredAsset> | null> {
  try {
    const res = await apiFetch(`/fantasy/rosters?leagueId=${leagueId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getLeagueRosteredAssets error:', err)
    return null
  }
}

/** GET /fantasy/rosters?userId={userId} — all roster entries across all of a user's teams */
export async function getFantasyRosterByUser(
  userId: string,
): Promise<Array<FantasyRosterEntry>> {
  try {
    const res = await apiFetch(`/fantasy/rosters?userId=${userId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyRosterByUser error:', err)
    return []
  }
}

/** Body for `PUT /fantasy/rosters/{teamId}/lineup` — the team's full set of starters; everyone else gets benched. */
export interface SaveLineupRequest {
  playerIds: Array<string>
  defIds: Array<string>
}

export type SaveLineupResult = { ok: true } | { ok: false; error: string }

/**
 * PUT /fantasy/rosters/{teamId}/lineup — replace one fantasy team's starters.
 * Idempotent (sending the same body twice is a no-op); team owner or ADMIN
 * only; native (SOB) leagues only — a league synced from Sleeper/ESPN 409s,
 * since the import pipeline overwrites that roster daily anyway. Starters
 * must fit the league's roster slots or the backend 400s.
 */
export async function saveFantasyLineup(
  teamId: string,
  request: SaveLineupRequest,
): Promise<SaveLineupResult> {
  try {
    const res = await apiFetch(`/fantasy/rosters/${teamId}/lineup`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please sign in again.',
      }
    }
    if (res.status === 409) {
      return {
        ok: false,
        error:
          "This league's roster is synced from an import and can't be edited here.",
      }
    }
    if (res.status === 400) {
      return {
        ok: false,
        error: "That lineup doesn't fit this league's roster slots.",
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not save the lineup (server returned ${res.status}).`,
      }
    }
    return { ok: true }
  } catch (err) {
    console.error('saveFantasyLineup error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

// ─── Third-party league import ────────────────────────────────────────────────
// `POST /import` links the caller's Sleeper or ESPN account and imports its
// leagues. Which fields matter depends on the provider: Sleeper takes a username
// and pulls *every* league that account has for the season; ESPN has no
// "list my leagues" call, so it takes one league id plus the two browser cookies
// that authorize reading it. The season is fixed server-side (`thirdparty.season`),
// which is why there is no season field here.

export type ImportProvider = 'sleeper' | 'espn'

/**
 * Body for `POST /import` — mirrors the Java `ImportRequestDto` record. Account
 * fields left blank fall back to whatever the user saved on a previous import
 * (`users.sleeper_username`, `espn_swid`, `espn_s2`); `espnLeagueId` never does.
 */
export interface ImportRequest {
  provider: ImportProvider
  sleeperUsername?: string
  espnLeagueId?: number
  swid?: string
  espnS2?: string
}

/** Response of `POST /import` — how many fetched leagues were written, and how many failed. */
export interface ImportResult {
  leaguesImported: number
  leaguesSkipped: number
}

/**
 * Outcome of an import attempt. Like `createLeague`, this carries the reason on
 * failure: the user is the only one who can fix a typo'd username or an expired
 * ESPN cookie, so the message has to reach them.
 */
export type ImportLeaguesResult =
  | { ok: true; result: ImportResult }
  | { ok: false; error: string }

/**
 * Pull the `{"error": "…"}` message the import controller returns. Those strings
 * are written to be shown to the user (the controller deliberately keeps request
 * cookies out of them), so they're preferred over anything we'd invent here.
 */
async function importErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown }
    if (typeof body.error === 'string' && body.error.trim() !== '')
      return body.error
  } catch {
    // no JSON body — fall through to the generic message
  }
  return fallback
}

/**
 * POST /import — link a provider account and import its leagues.
 *
 * The importing user comes from the JWT (`@AuthenticationPrincipal`), not the
 * body, so this has to go through `apiFetch`. The backend fetches from the
 * provider *before* saving anything, so a rejected username or cookie leaves the
 * user's saved credentials untouched — a failed attempt is safe to just retry.
 */
export async function importLeagues(
  request: ImportRequest,
): Promise<ImportLeaguesResult> {
  try {
    const res = await apiFetch('/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        error: 'Your session has expired. Please log in again.',
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: await importErrorMessage(
          res,
          `The import failed (server returned ${res.status}).`,
        ),
      }
    }

    return { ok: true, result: (await res.json()) as ImportResult }
  } catch (err) {
    console.error('importLeagues error:', err)
    return {
      ok: false,
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}

// ─── Session caches ───────────────────────────────────────────────────────────
// `/players/{id}` returns NflPlayerSummary, which carries the fantasy stats but
// no team key and no headshot — those only exist on the fuller NflPlayer shape
// from `/players/getAllActive`, and there is no per-player endpoint for it. So
// the directory is fetched once and shared by everything that needs to decorate
// a roster, rather than each caller paying for the whole list.

let playerDirectory: Promise<Map<string, NflPlayer>> | null = null

/** All active players keyed by `playerId`. Fetched at most once per session. */
export function getActivePlayerDirectory(): Promise<Map<string, NflPlayer>> {
  playerDirectory ??= getAllActivePlayers().then((players) => {
    // An empty list means the request failed (getAllActivePlayers swallows the
    // error and returns []) or the table is empty. Either way it isn't worth
    // caching — drop it so the next caller retries instead of being stuck with
    // blank badges for the rest of the session.
    if (players.length === 0) playerDirectory = null
    return new Map(players.map((p) => [p.playerId, p]))
  })
  return playerDirectory
}

const pointsTrends = new Map<string, Promise<Array<NflWeeklyPoints>>>()

/**
 * `/stats/weekly/trend/{id}` memoised per player. A roster row's sparkline and the
 * chart on the card the row opens are the same series, so they share one request —
 * and a season's worth of weeks doesn't change while the page is open.
 *
 * An empty series is evicted rather than cached, on the same reasoning as the
 * directory above: the helper collapses a failed request to `[]`, so caching it
 * would leave the trend blank for the rest of the session. The cost is that a
 * player who genuinely has no weekly rows re-requests (one 204) per mount.
 */
export function getPlayerTrend(
  playerId: string,
): Promise<Array<NflWeeklyPoints>> {
  let pending = pointsTrends.get(playerId)
  if (!pending) {
    pending = getPlayerPointsTrend(playerId).then((weeks) => {
      if (weeks.length === 0) pointsTrends.delete(playerId)
      return weeks
    })
    pointsTrends.set(playerId, pending)
  }
  return pending
}

const teams = new Map<string, Promise<NflTeam | null>>()

/**
 * `/teams/{key}` memoised per key, so the several things that need a team's
 * name, city, or colors on one screen share a single round trip. A failed
 * lookup is evicted rather than cached, letting the next caller retry.
 */
export function getTeam(teamKey: string): Promise<NflTeam | null> {
  const key = teamKey.toUpperCase()
  let pending = teams.get(key)
  if (!pending) {
    pending = getTeamByKey(key).then((team) => {
      if (!team) teams.delete(key)
      return team
    })
    teams.set(key, pending)
  }
  return pending
}

/**
 * Full display name for a team key ("KC" → "Kansas City Chiefs"), cached per
 * key. Falls back to the key itself, which is still better than an empty badge.
 */
export function getTeamName(teamKey: string): Promise<string> {
  return getTeam(teamKey).then(
    (team) => team?.fullName ?? teamKey.toUpperCase(),
  )
}
