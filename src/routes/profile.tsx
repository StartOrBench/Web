import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  Check,
  Download,
  HelpCircle,
  Loader2,
  Mail,
  Minus,
  Pencil,
  Plus,
  TrendingDown,
  TrendingUp,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react'
import type { UserLeagueTeam } from '@/data/dummy'
import { getFantasyLeagueById, getFantasyTeamsByUser, updateUser as saveUser } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useTour } from '@/context/TourContext'
import { useNflWeek } from '@/hooks/useNflWeek'

export const Route = createFileRoute('/profile')({
  component: ProfilePage,
})

const scoringBadgeColors: Record<string, string> = {
  PPR: 'bg-green-500/10 text-green-400 border-green-500/20',
  'Half-PPR': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Standard: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
}

const platformColors: Record<string, string> = {
  Sleeper: 'bg-purple-500/10 text-purple-400',
  ESPN: 'bg-red-500/10 text-red-400',
  Yahoo: 'bg-violet-500/10 text-violet-400',
  Native: 'bg-green-500/10 text-green-400',
}

function providerLabel(provider: string | null): string {
  if (!provider) return 'Native'
  return provider.charAt(0).toUpperCase() + provider.slice(1).toLowerCase()
}

function rankSuffix(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, updateUser } = useAuth()
  const { start: startTour } = useTour()
  const week = useNflWeek()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [form, setForm] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    username: user?.username ?? '',
    email: user?.email ?? '',
  })
  const [leagues, setLeagues] = useState<Array<UserLeagueTeam>>([])
  const [leaguesLoading, setLeaguesLoading] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    setLeaguesLoading(true)

    getFantasyTeamsByUser(user.id).then(async (teams) => {
      if (cancelled || teams.length === 0) {
        if (!cancelled) setLeaguesLoading(false)
        return
      }

      // Fetch league details for each team
      const leagueResults = await Promise.all(
        teams.map((team) => getFantasyLeagueById(team.leagueId))
      )

      // TS doesn't re-widen `cancelled` across repeated `await`s in the same
      // function, so it wrongly sees this as dead — but the cleanup below can
      // still flip it between awaits.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (cancelled) return

      const mapped: Array<UserLeagueTeam> = teams.map((team, i) => {
        const league = leagueResults[i]
        return {
          leagueId: String(team.leagueId),
          leagueName: league?.leagueName ?? `League ${team.leagueId}`,
          season: league?.season ?? new Date().getFullYear(),
          scoringType: 'PPR' as const,      // not in API response — keep default
          platform: providerLabel(league?.provider ?? null),
          numTeams: league?.numTeams ?? 0,
          teamName: team.teamName,
          rank: 0,                           // not available without fetching all teams
          wins: team.wins,
          losses: team.losses,
          ties: 0,
          pointsFor: team.totPoints,
          pointsAgainst: 0,                  // not in API response
          currentOpponent: '',               // not in API response
          myCurrentScore: 0,
          opponentCurrentScore: 0,
        }
      })

      setLeagues(mapped)
      setLeaguesLoading(false)
    }).catch(() => {
      if (!cancelled) setLeaguesLoading(false)
    })

    return () => { cancelled = true }
  }, [user?.id])

  // The profile is session-only, so unauthenticated visitors (including anyone
  // whose token just expired) are sent to sign in. Redirecting in an effect
  // keeps render side-effect free.
  useEffect(() => {
    if (!user) navigate({ to: '/login', search: { redirect: '/profile' } })
  }, [user, navigate])

  if (!user) return null

  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()

  async function handleSave() {
    setSaving(true)
    setSaveError(null)
    // The session is updated from the server's response rather than from `form`,
    // so what's on screen after a save is what was actually written.
    const result = await saveUser(user!.id, {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
    })
    setSaving(false)

    if (!result.ok) {
      // Staying in edit mode keeps the typed values around to correct.
      setSaveError(result.error)
      return
    }

    updateUser(result.user)
    setEditing(false)
  }

  function handleCancel() {
    setForm({
      firstName: user!.firstName,
      lastName: user!.lastName,
      username: user!.username,
      email: user!.email,
    })
    setSaveError(null)
    setEditing(false)
  }

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setSaveError(null)
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
    }
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="p-4 md:p-8 max-w-4xl mx-auto">

        {/* ── Profile Info ─────────────────────────────────────────── */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 mb-6 shadow-lg">
          <div className="flex items-start justify-between mb-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
              <User size={14} />
              Profile
            </h2>
            {!editing ? (
              <button
                onClick={() => {
                  setForm({
                    firstName: user.firstName,
                    lastName: user.lastName,
                    username: user.username,
                    email: user.email,
                  })
                  setSaveError(null)
                  setEditing(true)
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
              >
                <Pencil size={14} />
                Edit
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCancel}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-400 hover:text-white disabled:hover:text-gray-400 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors disabled:cursor-not-allowed"
                >
                  <X size={14} />
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-start gap-6">
            {/* Avatar */}
            <div className="flex-shrink-0 w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-black text-2xl shadow-lg">
              {initials || <User size={32} />}
            </div>

            {/* Fields */}
            <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="First Name"
                value={editing ? form.firstName : user.firstName}
                editing={editing}
                onChange={set('firstName')}
              />
              <Field
                label="Last Name"
                value={editing ? form.lastName : user.lastName}
                editing={editing}
                onChange={set('lastName')}
              />
              <Field
                label="Username"
                value={editing ? form.username : user.username}
                editing={editing}
                onChange={set('username')}
                icon={<User size={13} className="text-gray-500" />}
              />
              <Field
                label="Email"
                value={editing ? form.email : user.email}
                editing={editing}
                onChange={set('email')}
                type="email"
                icon={<Mail size={13} className="text-gray-500" />}
              />
            </div>
          </div>

          {saveError && (
            <div className="flex items-start gap-2 p-3 mt-5 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}
        </div>

        {/* ── My Leagues ───────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
              <Trophy size={14} />
              My Teams
              {leaguesLoading && <Loader2 size={13} className="animate-spin text-gray-500" />}
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600">2025 Season</span>
              <Link
                to="/import-league"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-colors"
              >
                <Download size={14} />
                Import
              </Link>
              <Link
                to="/create-league"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
              >
                <Plus size={14} />
                New League
              </Link>
            </div>
          </div>

          {!leaguesLoading && leagues.length === 0 && (
            <p className="text-sm text-gray-500">No teams yet</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {leagues.map((league) => {
              const isBye = league.currentOpponent === 'Bye Week'
              const winning = league.myCurrentScore > league.opponentCurrentScore
              const tied = league.myCurrentScore === league.opponentCurrentScore

              return (
                <div
                  key={league.leagueId}
                  className="bg-gray-800 border border-gray-700 rounded-2xl p-5 shadow-lg hover:border-gray-600 transition-colors flex flex-col gap-4"
                >
                  {/* Header row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{league.teamName}</p>
                      <p className="text-sm text-gray-400 truncate">{league.leagueName}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${scoringBadgeColors[league.scoringType]}`}>
                        {league.scoringType}
                      </span>
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-gray-900 rounded-xl p-2">
                      <p className="text-xs text-gray-500 mb-0.5">Record</p>
                      <p className="text-sm font-bold text-white">{league.wins}-{league.losses}</p>
                    </div>
                    <div className="bg-gray-900 rounded-xl p-2">
                      <p className="text-xs text-gray-500 mb-0.5">Rank</p>
                      <p className="text-sm font-bold text-white">{rankSuffix(league.rank)}</p>
                    </div>
                    <div className="bg-gray-900 rounded-xl p-2">
                      <p className="text-xs text-gray-500 mb-0.5">Pts For</p>
                      <p className="text-sm font-bold text-white">{league.pointsFor.toFixed(0)}</p>
                    </div>
                  </div>

                  {/* Current matchup */}
                  <div className="bg-gray-900 rounded-xl p-3">
                    <p className="text-xs text-gray-500 mb-2 flex items-center gap-1">
                      <CalendarDays size={11} />
                      Week {week} Matchup
                    </p>
                    {isBye ? (
                      <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <Minus size={14} />
                        <span>Bye Week</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {!tied && (winning
                            ? <TrendingUp size={14} className="text-green-400 flex-shrink-0" />
                            : <TrendingDown size={14} className="text-red-400 flex-shrink-0" />
                          )}
                          <span className={`text-sm font-black ${
                            tied ? 'text-gray-300' : winning ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {league.myCurrentScore.toFixed(1)}
                          </span>
                        </div>
                        <span className="text-xs text-gray-600 font-bold px-2">vs</span>
                        <div className="text-right min-w-0">
                          <span className="text-sm font-bold text-gray-300">{league.opponentCurrentScore.toFixed(1)}</span>
                          <p className="text-xs text-gray-500 truncate">{league.currentOpponent}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${platformColors[league.platform] ?? 'bg-gray-700 text-gray-400'}`}>
                        {league.platform}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-gray-500">
                        <Users size={11} />
                        {league.numTeams} teams
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-600">{league.season}</span>
                      <Link
                        to="/leagues/$leagueId"
                        params={{ leagueId: league.leagueId }}
                        className="text-xs font-medium text-green-400 hover:text-green-300 transition-colors"
                      >
                        View league
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── Help ─────────────────────────────────────────────────── */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-5 mt-6 shadow-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HelpCircle size={18} className="text-gray-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Need a refresher?</p>
              <p className="text-xs text-gray-400">Replay the guided tour of the dashboard, players, and your lineup.</p>
            </div>
          </div>
          <button
            onClick={() => startTour()}
            className="flex-shrink-0 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-colors"
          >
            Replay Tutorial
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Reusable field component ─────────────────────────────────────────────────

interface FieldProps {
  label: string
  value: string
  editing: boolean
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  type?: string
  icon?: React.ReactNode
}

function Field({ label, value, editing, onChange, type = 'text', icon }: FieldProps) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{label}</p>
      {editing ? (
        <input
          type={type}
          value={value}
          onChange={onChange}
          required
          className="w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors"
        />
      ) : (
        <div className="flex items-center gap-2 text-sm text-white">
          {icon}
          <span>{value || <span className="text-gray-500 italic">—</span>}</span>
        </div>
      )}
    </div>
  )
}
