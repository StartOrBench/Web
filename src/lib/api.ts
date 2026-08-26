import { clearSession, getToken } from '@/lib/auth'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

export interface UserDto {
  id: string        // matches Java record field "Id" → serialized as "id"
  username: string
  email: string
  firstName: string
  lastName: string
}

export interface LoginRequest {
  login: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  firstName: string
  lastName: string
  password: string
}

/** Result of an authentication call: the app JWT plus the user profile. */
export interface AuthResult {
  token: string
  user: UserDto
}

// Backend responses carry the user id under one of these keys depending on the
// endpoint (`/login` → userId, `/register` → Id), so normalize when mapping.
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
    id: data.id ?? data.Id ?? data.userId ?? '',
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
export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getToken()
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  if (res.status === 401) clearSession()
  return res
}

export async function registerUser(request: RegisterRequest): Promise<UserDto | null | 'conflict'> {
  try {
    const res = await fetch(`${BASE_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (res.status === 409) return 'conflict'
    if (!res.ok) return null
    const data = (await res.json()) as AuthResponse
    return toUserDto(data)
  } catch (err) {
    console.error('registerUser error:', err)
    return null
  }
}

export async function loginUser(request: LoginRequest): Promise<AuthResult | null> {
  try {
    const res = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (!res.ok) return null
    const data = (await res.json()) as AuthResponse
    if (!data.token) return null
    return { token: data.token, user: toUserDto(data) }
  } catch (err) {
    console.error('loginUser error:', err)
    return null
  }
}

/**
 * Exchange a Google ID token (from the "Sign in with Google" flow) for the app's
 * own JWT. Posts the ID token to the backend, which verifies it with Google,
 * upserts the user, and returns a LoginResponse-shaped payload.
 */
export async function loginWithGoogle(idToken: string): Promise<AuthResult | null> {
  try {
    const res = await fetch(`${BASE_URL}/oauth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as AuthResponse
    if (!data.token) return null
    return { token: data.token, user: toUserDto(data) }
  } catch (err) {
    console.error('loginWithGoogle error:', err)
    return null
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
}

// ─── NFL Player Summary (from search / findById / team roster endpoints) ─────

export interface NflPlayerSummary {
  id: string
  name: string
  Position: string // capital P — matches the Java record field name
  avgFantasyPoints: number | null
  totalFantasyPoints: number | null
  projectedPoints: number | null
  previousWeekPoints: number | null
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
}

// ─── Fantasy Leagues ──────────────────────────────────────────────────────────

export interface FantasyLeague {
  leagueId: number
  externalId: number | null
  provider: string | null // e.g. 'SLEEPER'; null for natively-created leagues
  season: number
  leagueName: string
  rosterSize: number
  numTeams: number
  leagueRules: unknown | null // shape varies by provider — not parsed client-side yet
  draftId: number | null
  createdAt: string | null
  updatedAt: string | null
}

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
  is_starter: boolean
  createdAt: string | null
  updatedAt: string | null
  teamAbbr: string | null
}

// ─── Player endpoints ─────────────────────────────────────────────────────────

/** GET /players/{playerId} — returns NflPlayerSummary (stats) or null */
export async function getPlayerById(playerId: string): Promise<NflPlayerSummary | null> {
  try {
    const res = await fetch(`${BASE_URL}/players/${playerId}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getPlayerById error:', err)
    return null
  }
}

/** GET /players?name= — returns summary list (fantasy stats, no headshot) */
export async function searchPlayersByName(name: string): Promise<NflPlayerSummary[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/players?name=${encodeURIComponent(name)}`,
    )
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('searchPlayersByName error:', err)
    return []
  }
}

/** GET /players/getAllActive — returns all active players with full data */
export async function getAllActivePlayers(): Promise<NflPlayer[]> {
  try {
    const res = await fetch(`${BASE_URL}/players/getAllActive`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getAllActivePlayers error:', err)
    return []
  }
}

/** GET /players/getAllActive/{position}/all — all active players for a position */
export async function getActivePlayersByPositionAll(position: string): Promise<NflPlayer[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/players/getAllActive/${position.toUpperCase()}/all`,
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
): Promise<NflPlayer[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/players/getAllActive/${position.toUpperCase()}?page=${page}&size=${size}`,
    )
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getActivePlayersByPositionPaged error:', err)
    return []
  }
}

// ─── Team endpoints ───────────────────────────────────────────────────────────

export async function getTeamByKey(teamKey: string): Promise<NflTeam | null> {
  try {
    const res = await fetch(`${BASE_URL}/teams/${teamKey.toUpperCase()}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getTeamByKey error:', err)
    return null
  }
}

/** GET /teams/{teamKey}/roster — player summaries with season stats for a team */
export async function getTeamRoster(teamKey: string): Promise<NflPlayerSummary[]> {
  try {
    const res = await fetch(`${BASE_URL}/teams/${teamKey.toUpperCase()}/roster`)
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
): Promise<NflPlayerSummary[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/teams/${teamKey.toUpperCase()}/${position.toUpperCase()}`,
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
export async function getWeeklyTopFive(week: number): Promise<NflWeeklyLeader[]> {
  try {
    const res = await fetch(`${BASE_URL}/stats/weekly/${week}/top_five`)
    if (res.status === 204) return []
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getWeeklyTopFive error:', err)
    return []
  }
}

// ─── Fantasy League endpoints ─────────────────────────────────────────────────

/** GET /fantasy/leagues/{leagueId} */
export async function getFantasyLeagueById(leagueId: number): Promise<FantasyLeague | null> {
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

// ─── Fantasy Team endpoints ───────────────────────────────────────────────────

/** GET /fantasy/teams/{userTeamId} */
export async function getFantasyTeamById(userTeamId: string): Promise<FantasyTeamInfo | null> {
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
export async function getFantasyTeamsByUser(userId: string): Promise<FantasyTeamInfo[]> {
  try {
    const res = await apiFetch(`/fantasy/teams?userId=${userId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyTeamsByUser error:', err)
    return []
  }
}

// ─── Fantasy Roster endpoints ─────────────────────────────────────────────────

/** GET /fantasy/rosters/{id} */
export async function getFantasyRosterEntryById(id: number): Promise<FantasyRosterEntry | null> {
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
export async function getFantasyRosterByTeam(rosterId: string): Promise<FantasyRosterEntry[]> {
  try {
    const res = await apiFetch(`/fantasy/rosters?rosterId=${rosterId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyRosterByTeam error:', err)
    return []
  }
}

/** GET /fantasy/rosters?userId={userId} — all roster entries across all of a user's teams */
export async function getFantasyRosterByUser(userId: string): Promise<FantasyRosterEntry[]> {
  try {
    const res = await apiFetch(`/fantasy/rosters?userId=${userId}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch (err) {
    console.error('getFantasyRosterByUser error:', err)
    return []
  }
}
