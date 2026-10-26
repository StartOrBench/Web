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

export const dummyNews: Array<NewsArticle> = [
  {
    id: '1',
    title: 'Patrick Mahomes clears concussion protocol, expected to start Sunday',
    summary:
      'Kansas City Chiefs quarterback Patrick Mahomes has been cleared from concussion protocol and is fully expected to start against the Raiders on Sunday. Coach Andy Reid confirmed the news after Friday practice, calling Mahomes "100 percent."',
    source: 'ESPN',
    publishedAt: '2026-03-03T10:30:00Z',
    category: 'injury',
    imageUrl: 'https://placehold.co/800x400/1e3a5f/ffffff?text=NFL+News',
    playerName: 'Patrick Mahomes',
    teamKey: 'KC',
  },
  {
    id: '2',
    title: 'Justin Jefferson signs record-breaking extension with the Vikings',
    summary:
      'Wide receiver Justin Jefferson has agreed to a massive four-year, $140 million extension with the Minnesota Vikings, making him the highest-paid non-quarterback in NFL history. Jefferson expressed excitement about remaining in Minnesota long-term.',
    source: 'NFL Network',
    publishedAt: '2026-03-02T15:00:00Z',
    category: 'trade',
    imageUrl: 'https://placehold.co/800x400/4a1942/ffffff?text=NFL+News',
    playerName: 'Justin Jefferson',
    teamKey: 'MIN',
  },
  {
    id: '3',
    title: 'CeeDee Lamb emerges as the top waiver wire pickup heading into playoffs',
    summary:
      'Fantasy analysts are pointing to CeeDee Lamb as the must-add on the waiver wire this week. With a favorable schedule down the stretch including matchups against bottom-tier defenses, Lamb has ceiling-breaking upside for fantasy playoffs.',
    source: 'The Athletic',
    publishedAt: '2026-03-02T09:00:00Z',
    category: 'waiver',
    imageUrl: 'https://placehold.co/800x400/003594/ffffff?text=Fantasy+Analysis',
    playerName: 'CeeDee Lamb',
    teamKey: 'DAL',
  },
  {
    id: '4',
    title: 'Fantasy Week 15 start/sit recommendations and projections',
    summary:
      'Our analysts break down every start/sit decision for Week 15. Christian McCaffrey, despite hamstring concerns, remains a lock in all formats. Meanwhile, Tyreek Hill faces a tough shadow corner and should be managed carefully in standard leagues.',
    source: 'FantasyPros',
    publishedAt: '2026-03-01T12:00:00Z',
    category: 'analysis',
    imageUrl: 'https://placehold.co/800x400/0b6623/ffffff?text=Start%2FSit',
  },
  {
    id: '5',
    title: 'Davante Adams trade rumors heating up ahead of deadline',
    summary:
      'Multiple league sources confirm that the Las Vegas Raiders are fielding trade calls for wide receiver Davante Adams. Several contenders are reportedly interested, with the 49ers and Cowboys leading the pack. Adams has struggled with drops this season.',
    source: 'Pro Football Talk',
    publishedAt: '2026-03-01T08:30:00Z',
    category: 'trade',
    imageUrl: 'https://placehold.co/800x400/a5acaf/000000?text=NFL+News',
    playerName: 'Davante Adams',
    teamKey: 'LV',
  },
  {
    id: '6',
    title: "Stefon Diggs listed as questionable with knee injury",
    summary:
      'Houston Texans wide receiver Stefon Diggs was listed as questionable on Wednesday\'s injury report with a knee injury. The team is cautious but expects him to practice in limited fashion Thursday and Friday.',
    source: 'ESPN',
    publishedAt: '2026-02-28T16:00:00Z',
    category: 'injury',
    imageUrl: 'https://placehold.co/800x400/03202f/ffffff?text=Injury+Report',
    playerName: 'Stefon Diggs',
    teamKey: 'HOU',
  },
  {
    id: '7',
    title: 'Running back committee analysis: Where to find value in fantasy',
    summary:
      'The rise of the running back committee continues to make fantasy decisions harder. We break down which handcuffs are worth rostering, which RBs own their backfields outright, and the best value plays on the waiver wire.',
    source: 'The Ringer',
    publishedAt: '2026-02-28T10:00:00Z',
    category: 'analysis',
    imageUrl: 'https://placehold.co/800x400/2d2d2d/ffffff?text=RB+Analysis',
  },
  {
    id: '8',
    title: 'Best available free agents to target on your waiver wire',
    summary:
      'With injuries piling up across the league, the waiver wire is more important than ever. Here are our top 10 pickups including a sleeper tight end and a rushing quarterback who has become fantasy gold.',
    source: 'FantasyPros',
    publishedAt: '2026-02-27T14:00:00Z',
    category: 'waiver',
    imageUrl: 'https://placehold.co/800x400/1a472a/ffffff?text=Waiver+Wire',
  },
]

// ─── League Standings ────────────────────────────────────────────────────────

export const dummyStandings: Array<FantasyStanding> = [
  { rank: 1, teamName: 'Gridiron Gurus', owner: 'Alex Z.', wins: 11, losses: 2, ties: 0, pointsFor: 1842.4, pointsAgainst: 1534.2, streak: '3W' },
  { rank: 2, teamName: 'Touchdown Titans', owner: 'You', wins: 10, losses: 3, ties: 0, pointsFor: 1798.6, pointsAgainst: 1612.8, streak: '1W' },
  { rank: 3, teamName: 'Red Zone Rangers', owner: 'Mike T.', wins: 9, losses: 4, ties: 0, pointsFor: 1721.0, pointsAgainst: 1689.5, streak: '2W' },
  { rank: 4, teamName: 'Blitz Kings', owner: 'Sarah P.', wins: 8, losses: 5, ties: 0, pointsFor: 1654.2, pointsAgainst: 1701.3, streak: '1L' },
  { rank: 5, teamName: 'The Bomb Squad', owner: 'David L.', wins: 7, losses: 6, ties: 0, pointsFor: 1601.8, pointsAgainst: 1623.4, streak: '3L' },
  { rank: 6, teamName: 'Fantasy Phenoms', owner: 'Chris R.', wins: 7, losses: 6, ties: 0, pointsFor: 1589.9, pointsAgainst: 1596.7, streak: '1W' },
  { rank: 7, teamName: 'Yards After Contact', owner: 'Emily K.', wins: 6, losses: 7, ties: 0, pointsFor: 1532.1, pointsAgainst: 1678.4, streak: '2L' },
  { rank: 8, teamName: 'The Sleeper Picks', owner: 'Jordan B.', wins: 5, losses: 8, ties: 0, pointsFor: 1498.7, pointsAgainst: 1712.3, streak: '1W' },
  { rank: 9, teamName: 'Pigskin Pirates', owner: 'Tyler M.', wins: 4, losses: 9, ties: 0, pointsFor: 1432.5, pointsAgainst: 1789.0, streak: '4L' },
  { rank: 10, teamName: 'Hail Mary Squad', owner: 'Rachel S.', wins: 2, losses: 11, ties: 0, pointsFor: 1298.3, pointsAgainst: 1876.2, streak: '6L' },
]

// ─── Weekly Matchups ─────────────────────────────────────────────────────────

export const dummyMatchups: Array<WeeklyMatchup> = [
  { id: 'm1', week: 15, homeTeam: 'Touchdown Titans', homeOwner: 'You', homeScore: 142.8, awayTeam: 'Red Zone Rangers', awayOwner: 'Mike T.', awayScore: 131.4, isCompleted: false },
  { id: 'm2', week: 15, homeTeam: 'Gridiron Gurus', homeOwner: 'Alex Z.', homeScore: 168.2, awayTeam: 'Blitz Kings', awayOwner: 'Sarah P.', awayScore: 120.7, isCompleted: false },
  { id: 'm3', week: 15, homeTeam: 'Fantasy Phenoms', homeOwner: 'Chris R.', homeScore: 98.4, awayTeam: 'The Bomb Squad', awayOwner: 'David L.', awayScore: 115.9, isCompleted: false },
  { id: 'm4', week: 15, homeTeam: 'Yards After Contact', homeOwner: 'Emily K.', homeScore: 89.2, awayTeam: 'The Sleeper Picks', awayOwner: 'Jordan B.', awayScore: 124.1, isCompleted: false },
  { id: 'm5', week: 15, homeTeam: 'Pigskin Pirates', homeOwner: 'Tyler M.', homeScore: 77.6, awayTeam: 'Hail Mary Squad', awayOwner: 'Rachel S.', awayScore: 82.3, isCompleted: false },
]

// ─── My Team Roster ──────────────────────────────────────────────────────────

export const dummyMyTeam: Array<MyTeamPlayer> = [
  // Starters
  {
    id: 'p1', rosterId: 'dummy-team', name: 'Patrick Mahomes', position: 'QB', teamKey: 'KC', teamName: 'Kansas City Chiefs',
    projectedPoints: 28.4, lastWeekPoints: 32.1, status: 'active', isStarter: true, slot: 'QB',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3139477.png',
  },
  {
    id: 'p2', rosterId: 'dummy-team', name: 'Christian McCaffrey', position: 'RB', teamKey: 'SF', teamName: 'San Francisco 49ers',
    projectedPoints: 24.6, lastWeekPoints: 18.9, status: 'questionable', isStarter: true, slot: 'RB1',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3054211.png',
  },
  {
    id: 'p3', rosterId: 'dummy-team', name: 'Derrick Henry', position: 'RB', teamKey: 'BAL', teamName: 'Baltimore Ravens',
    projectedPoints: 19.2, lastWeekPoints: 22.4, status: 'active', isStarter: true, slot: 'RB2',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3054245.png',
  },
  {
    id: 'p4', rosterId: 'dummy-team', name: 'CeeDee Lamb', position: 'WR', teamKey: 'DAL', teamName: 'Dallas Cowboys',
    projectedPoints: 22.8, lastWeekPoints: 26.5, status: 'active', isStarter: true, slot: 'WR1',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4241389.png',
  },
  {
    id: 'p5', rosterId: 'dummy-team', name: 'Tyreek Hill', position: 'WR', teamKey: 'MIA', teamName: 'Miami Dolphins',
    projectedPoints: 18.4, lastWeekPoints: 14.2, status: 'active', isStarter: true, slot: 'WR2',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3054211.png',
  },
  {
    id: 'p6', rosterId: 'dummy-team', name: 'Travis Kelce', position: 'TE', teamKey: 'KC', teamName: 'Kansas City Chiefs',
    projectedPoints: 16.7, lastWeekPoints: 19.8, status: 'active', isStarter: true, slot: 'TE',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/2576980.png',
  },
  {
    id: 'p7', rosterId: 'dummy-team', name: 'Justin Jefferson', position: 'WR', teamKey: 'MIN', teamName: 'Minnesota Vikings',
    projectedPoints: 20.1, lastWeekPoints: 17.3, status: 'active', isStarter: true, slot: 'FLEX',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4262921.png',
  },
  {
    id: 'p8', rosterId: 'dummy-team', name: 'Harrison Butker', position: 'K', teamKey: 'KC', teamName: 'Kansas City Chiefs',
    projectedPoints: 9.2, lastWeekPoints: 11.0, status: 'active', isStarter: true, slot: 'K',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3054984.png',
  },
  {
    id: 'p9', rosterId: 'dummy-team', name: 'San Francisco 49ers', position: 'DEF', teamKey: 'SF', teamName: 'San Francisco 49ers',
    projectedPoints: 10.4, lastWeekPoints: 13.0, status: 'active', isStarter: true, slot: 'DEF',
    headshotUrl: 'https://a.espncdn.com/i/teamlogos/nfl/500/sf.png',
  },
  // Bench
  {
    id: 'p10', rosterId: 'dummy-team', name: 'Jaylen Waddle', position: 'WR', teamKey: 'MIA', teamName: 'Miami Dolphins',
    projectedPoints: 14.8, lastWeekPoints: 8.4, status: 'active', isStarter: false, slot: 'BN',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4426348.png',
  },
  {
    id: 'p11', rosterId: 'dummy-team', name: 'Tony Pollard', position: 'RB', teamKey: 'TEN', teamName: 'Tennessee Titans',
    projectedPoints: 11.2, lastWeekPoints: 9.7, status: 'active', isStarter: false, slot: 'BN',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4037523.png',
  },
  {
    id: 'p12', rosterId: 'dummy-team', name: 'Stefon Diggs', position: 'WR', teamKey: 'HOU', teamName: 'Houston Texans',
    projectedPoints: 12.6, lastWeekPoints: 6.2, status: 'questionable', isStarter: false, slot: 'BN',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/2976516.png',
  },
  {
    id: 'p13', rosterId: 'dummy-team', name: 'Sam LaPorta', position: 'TE', teamKey: 'DET', teamName: 'Detroit Lions',
    projectedPoints: 10.8, lastWeekPoints: 14.3, status: 'active', isStarter: false, slot: 'BN',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4427985.png',
  },
  {
    id: 'p14', rosterId: 'dummy-team', name: 'Gus Edwards', position: 'RB', teamKey: 'LAC', teamName: 'Los Angeles Chargers',
    projectedPoints: 8.4, lastWeekPoints: 11.6, status: 'out', isStarter: false, slot: 'IR',
    headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3056750.png',
  },
]

// ─── Recent Transactions ─────────────────────────────────────────────────────

export const dummyTransactions: Array<RecentTransaction> = [
  { id: 't1', type: 'add', playerName: 'Sam LaPorta', position: 'TE', teamKey: 'DET', fantasyTeam: 'Touchdown Titans', timestamp: '2026-03-02T18:00:00Z' },
  { id: 't2', type: 'drop', playerName: 'Cole Kmet', position: 'TE', teamKey: 'CHI', fantasyTeam: 'Touchdown Titans', timestamp: '2026-03-02T18:00:00Z' },
  { id: 't3', type: 'add', playerName: 'Tony Pollard', position: 'RB', teamKey: 'TEN', fantasyTeam: 'Touchdown Titans', timestamp: '2026-03-01T10:30:00Z' },
  { id: 't4', type: 'trade', playerName: 'Davante Adams', position: 'WR', teamKey: 'LV', fantasyTeam: 'Touchdown Titans', timestamp: '2026-02-28T14:00:00Z' },
]

// ─── Top Performers (Week 14) ────────────────────────────────────────────────

export const dummyTopPerformers: Array<TopPerformer> = [
  { rank: 1, playerName: 'Josh Allen', position: 'QB', teamKey: 'BUF', points: 48.2, headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3918298.png' },
  { rank: 2, playerName: 'Christian McCaffrey', position: 'RB', teamKey: 'SF', points: 42.7, headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3054211.png' },
  { rank: 3, playerName: 'CeeDee Lamb', position: 'WR', teamKey: 'DAL', points: 38.5, headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4241389.png' },
  { rank: 4, playerName: 'Travis Kelce', position: 'TE', teamKey: 'KC', points: 34.1, headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/2576980.png' },
  { rank: 5, playerName: 'Derrick Henry', position: 'RB', teamKey: 'BAL', points: 31.8, headshotUrl: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3054245.png' },
]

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

export const dummyUserLeagues: Array<UserLeagueTeam> = [
  {
    leagueId: 'l1',
    leagueName: 'The Gridiron Gang',
    season: 2025,
    scoringType: 'PPR',
    platform: 'Sleeper',
    numTeams: 10,
    teamName: 'Touchdown Titans',
    rank: 2,
    wins: 10,
    losses: 3,
    ties: 0,
    pointsFor: 1798.6,
    pointsAgainst: 1612.8,
    currentOpponent: 'Red Zone Rangers',
    myCurrentScore: 142.8,
    opponentCurrentScore: 131.4,
  },
  {
    leagueId: 'l2',
    leagueName: 'Office League 2025',
    season: 2025,
    scoringType: 'Half-PPR',
    platform: 'ESPN',
    numTeams: 12,
    teamName: 'Mahomes Magic',
    rank: 5,
    wins: 7,
    losses: 6,
    ties: 0,
    pointsFor: 1423.2,
    pointsAgainst: 1489.0,
    currentOpponent: 'The Blitz Boyz',
    myCurrentScore: 98.4,
    opponentCurrentScore: 104.1,
  },
  {
    leagueId: 'l3',
    leagueName: 'Redraft Royale',
    season: 2025,
    scoringType: 'Standard',
    platform: 'Yahoo',
    numTeams: 8,
    teamName: 'Fourth & Forever',
    rank: 1,
    wins: 11,
    losses: 2,
    ties: 0,
    pointsFor: 1654.9,
    pointsAgainst: 1320.5,
    currentOpponent: 'Bye Week',
    myCurrentScore: 0,
    opponentCurrentScore: 0,
  },
  {
    leagueId: 'l4',
    leagueName: 'Dynasty Bros 2025',
    season: 2025,
    scoringType: 'PPR',
    platform: 'Sleeper',
    numTeams: 14,
    teamName: 'The Algorithm',
    rank: 8,
    wins: 5,
    losses: 8,
    ties: 0,
    pointsFor: 1198.4,
    pointsAgainst: 1401.7,
    currentOpponent: 'Waiver Wire Warriors',
    myCurrentScore: 61.2,
    opponentCurrentScore: 87.9,
  },
]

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
