// ─── Types ─────────────────────────────────────────────────────────────────

export interface NewsArticle {
  id: string
  title: string
  summary: string
  source: string
  publishedAt: string
  category: 'injury' | 'trade' | 'analysis' | 'waiver'
  imageUrl: string
  playerName?: string
  teamKey?: string
}

export interface FantasyStanding {
  rank: number
  teamName: string
  owner: string
  wins: number
  losses: number
  ties: number
  pointsFor: number
  pointsAgainst: number
  streak: string
}

export interface WeeklyMatchup {
  id: string
  week: number
  homeTeam: string
  homeOwner: string
  homeScore: number
  awayTeam: string
  awayOwner: string
  awayScore: number
  isCompleted: boolean
}

export interface MyTeamPlayer {
  id: string
  /** The fantasy team (`fantasy_rosters.roster_id`) this player is rostered on — which lineup a save writes to. */
  rosterId: string
  name: string
  position: string
  teamKey: string
  teamName: string
  projectedPoints: number
  lastWeekPoints: number
  status: 'active' | 'questionable' | 'out' | 'bye'
  headshotUrl: string
  isStarter: boolean
  slot: string
}

export interface RecentTransaction {
  id: string
  type: 'add' | 'drop' | 'trade'
  playerName: string
  position: string
  teamKey: string
  fantasyTeam: string
  timestamp: string
}

export interface TopPerformer {
  rank: number
  playerName: string
  position: string
  teamKey: string
  points: number
  headshotUrl: string
}

// ─── News Articles ──────────────────────────────────────────────────────────

// ─── League Standings ────────────────────────────────────────────────────────

// ─── Weekly Matchups ─────────────────────────────────────────────────────────

// ─── My Team Roster ──────────────────────────────────────────────────────────

// ─── Recent Transactions ─────────────────────────────────────────────────────

// ─── Top Performers (Week 14) ────────────────────────────────────────────────

// ─── User League Teams ───────────────────────────────────────────────────────

export interface UserLeagueTeam {
  leagueId: string
  leagueName: string
  season: number
  scoringType: 'PPR' | 'Half-PPR' | 'Standard'
  platform: string
  numTeams: number
  teamName: string
  rank: number
  wins: number
  losses: number
  ties: number
  pointsFor: number
  pointsAgainst: number
  currentOpponent: string
  myCurrentScore: number
  opponentCurrentScore: number
}

// ─── Team colors map ─────────────────────────────────────────────────────────

function hexLuminance(hex: string): number {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16) / 255
  const g = parseInt(h.slice(2, 4), 16) / 255
  const b = parseInt(h.slice(4, 6), 16) / 255
  return 0.299 * r + 0.587 * g + 0.114 * b
}

/** Returns inline styles for a team badge pill, choosing a readable text color. */
export function getTeamBadgeStyle(teamKey: string): { color: string; backgroundColor: string; border: string } {
  const colors = teamColors[teamKey]
  if (!colors) {
    return { color: '#9ca3af', backgroundColor: '#37415126', border: '1px solid #3741514D' }
  }
  const primaryLum = hexLuminance(colors.primary)
  const secondaryLum = hexLuminance(colors.secondary)
  const textColor =
    primaryLum >= 0.2 ? colors.primary
    : secondaryLum >= 0.2 ? colors.secondary
    : '#e5e7eb'
  return {
    color: textColor,
    backgroundColor: colors.primary + '26',
    border: `1px solid ${colors.primary}4D`,
  }
}

// ESPN's logo CDN slugs match our team keys lowercased, except Washington.
const ESPN_LOGO_SLUGS: Record<string, string> = {
  WAS: 'wsh',
}

/** Public ESPN team-logo URL for a team key (e.g. "KC" -> kc.png, "WAS" -> wsh.png). */
export function getTeamLogoUrl(teamKey: string): string {
  const slug = ESPN_LOGO_SLUGS[teamKey] ?? teamKey.toLowerCase()
  return `https://a.espncdn.com/i/teamlogos/nfl/500/${slug}.png`
}

export const teamColors: Record<string, { primary: string; secondary: string } | undefined> = {
  KC: { primary: '#E31837', secondary: '#FFB81C' },
  SF: { primary: '#AA0000', secondary: '#B3995D' },
  DAL: { primary: '#003594', secondary: '#041E42' },
  MIA: { primary: '#008E97', secondary: '#FC4C02' },
  MIN: { primary: '#4F2683', secondary: '#FFC62F' },
  BAL: { primary: '#241773', secondary: '#9E7C0C' },
  BUF: { primary: '#00338D', secondary: '#C60C30' },
  HOU: { primary: '#03202F', secondary: '#A71930' },
  DET: { primary: '#0076B6', secondary: '#B0B7BC' },
  LAC: { primary: '#0080C6', secondary: '#FFC20E' },
  TEN: { primary: '#0C2340', secondary: '#4B92DB' },
  LV: { primary: '#000000', secondary: '#A5ACAF' },
  GB: { primary: '#203731', secondary: '#FFB612' },
  NE: { primary: '#002244', secondary: '#C60C30' },
  PHI: { primary: '#004C54', secondary: '#A5ACAF' },
  SEA: { primary: '#002244', secondary: '#69BE28' },
}
