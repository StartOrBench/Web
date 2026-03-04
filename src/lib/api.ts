const BASE_URL = 'http://localhost:8080'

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
