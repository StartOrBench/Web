const BASE_URL = 'http://localhost:8080'

export interface UserDto {
  userId: string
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

export async function registerUser(request: RegisterRequest): Promise<UserDto | null | 'conflict'> {
  try {
    const res = await fetch(`${BASE_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (res.status === 409) return 'conflict'
    if (!res.ok) return null
    return res.json()
  } catch (err) {
    console.error('registerUser error:', err)
    return null
  }
}

export async function loginUser(request: LoginRequest): Promise<UserDto | null> {
  try {
    const res = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (!res.ok) return null
    return res.json()
  } catch (err) {
    console.error('loginUser error:', err)
    return null
  }
}

export interface NflPlayer {
  playerId: number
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

export async function getPlayerById(playerId: number): Promise<NflPlayer | null> {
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

export async function searchPlayersByName(name: string): Promise<NflPlayer[]> {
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
