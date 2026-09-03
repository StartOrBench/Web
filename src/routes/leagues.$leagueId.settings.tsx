import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  Send,
  SlidersHorizontal,
  UserPlus,
  Users,
} from 'lucide-react'
import type { FantasyLeague } from '@/lib/api'
import { inviteToLeague } from '@/lib/api'
import LeaguePageShell from '@/components/LeaguePageShell'
import LeagueRulesCard from '@/components/LeagueRulesCard'
import SectionCard from '@/components/ui/SectionCard'

interface SettingsSearch {
  /** Set right after league creation so the page can confirm it worked. */
  created?: boolean
}

export const Route = createFileRoute('/leagues/$leagueId/settings')({
  component: LeagueSettingsPage,
  validateSearch: (search: Record<string, unknown>): SettingsSearch => ({
    created:
      search.created === true ||
      search.created === '1' ||
      search.created === 'true',
  }),
})

function LeagueSettingsPage() {
  const { leagueId } = Route.useParams()
  const { created } = Route.useSearch()

  return (
    <LeaguePageShell leagueId={Number(leagueId)} active="settings">
      {(league) => (
        <LeagueSettings league={league} justCreated={created === true} />
      )}
    </LeaguePageShell>
  )
}

function LeagueSettings({
  league,
  justCreated,
}: {
  league: FantasyLeague
  justCreated: boolean
}) {
  return (
    <div className="space-y-6">
      {justCreated && (
        <div
          role="status"
          className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-green-950/50 border border-green-800 text-sm"
        >
          <CheckCircle2
            size={17}
            className="mt-0.5 flex-shrink-0 text-green-400"
          />
          <div>
            <p className="font-semibold text-green-300">League created</p>
            <p className="text-green-200/80 mt-0.5">
              You're the commissioner of {league.leagueName}. Invite your
              managers below.
            </p>
          </div>
        </div>
      )}

      <InviteManagers league={league} />
      <LeagueMembers league={league} />
      <LeagueDetails league={league} />
      <LeagueRulesCard league={league} />

      <NotBackedNotice />
    </div>
  )
}

// ── Invite managers ───────────────────────────────────────────────────────────

type InviteState =
  | { status: 'idle' }
  | { status: 'sending' }
  | { status: 'sent' }
  | { status: 'failed'; message: string }

function InviteManagers({ league }: { league: FantasyLeague }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<InviteState>({ status: 'idle' })

  const trimmed = email.trim()
  // Deliberately loose — the server is the real authority on what's valid.
  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault()
    if (!looksLikeEmail) return

    setState({ status: 'sending' })
    const result = await inviteToLeague(league.leagueId, trimmed)

    if (result.ok) {
      setState({ status: 'sent' })
      setEmail('')
    } else {
      setState({ status: 'failed', message: result.error })
    }
  }

  return (
    <SectionCard
      title="Invite Managers"
      description={`Send an invite to join ${league.leagueName}.`}
      icon={UserPlus}
    >
      <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Mail
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setState({ status: 'idle' })
            }}
            placeholder="manager@example.com"
            aria-label="Manager email address"
            className="w-full pl-9 pr-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors"
          />
        </div>
        <button
          type="submit"
          disabled={!looksLikeEmail || state.status === 'sending'}
          className="flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          {state.status === 'sending' ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Sending…
            </>
          ) : (
            <>
              <Send size={15} />
              Invite
            </>
          )}
        </button>
      </form>

      {state.status === 'sent' && (
        <p className="flex items-center gap-1.5 text-sm text-green-400 mt-3">
          <CheckCircle2 size={15} />
          Invite sent.
        </p>
      )}
      {state.status === 'failed' && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-sm text-amber-300 mt-3"
        >
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
          {state.message}
        </p>
      )}
    </SectionCard>
  )
}

// ── Members ───────────────────────────────────────────────────────────────────

function LeagueMembers({ league }: { league: FantasyLeague }) {
  return (
    <SectionCard
      title="Teams"
      description={`This league has room for ${league.numTeams} teams.`}
      icon={Users}
    >
      <div className="flex items-start gap-2 text-sm text-gray-400">
        <Info size={16} className="mt-0.5 flex-shrink-0 text-gray-500" />
        <p>
          The roster of managers can't be shown yet — the API can look up
          fantasy teams by user (
          <code className="text-gray-300">/fantasy/teams?userId=</code>) but has
          no endpoint that lists the teams in a league. Once one exists, this
          section will list every manager and their team.
        </p>
      </div>
    </SectionCard>
  )
}

// ── League details ────────────────────────────────────────────────────────────

function LeagueDetails({ league }: { league: FantasyLeague }) {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'League Name', value: league.leagueName },
    { label: 'Season', value: String(league.season) },
    { label: 'Teams', value: `${league.numTeams} teams` },
    { label: 'Roster Size', value: `${league.rosterSize} players` },
    {
      label: 'Created',
      value: league.createdAt
        ? new Date(league.createdAt).toLocaleDateString()
        : '—',
    },
  ]

  return (
    <SectionCard
      title="League Details"
      description="Core settings for this league."
      icon={SlidersHorizontal}
    >
      <div className="divide-y divide-gray-700 rounded-xl overflow-hidden border border-gray-700">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex items-center justify-between px-4 py-3 bg-gray-900"
          >
            <span className="text-sm text-gray-400">{label}</span>
            <span className="text-sm font-semibold text-white text-right">
              {value}
            </span>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

// ── Honest footer about what isn't wired up ───────────────────────────────────

function NotBackedNotice() {
  return (
    <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-gray-900 border border-gray-800 text-xs text-gray-500">
      <Info size={14} className="mt-0.5 flex-shrink-0" />
      <p>
        Editing league details and rules isn't available yet. The backend's{' '}
        <code className="text-gray-400">
          PUT /fantasy/leagues/update/&#123;leagueId&#125;
        </code>{' '}
        is still a stub and the{' '}
        <code className="text-gray-400">RulesetDto</code> it accepts has no
        fields, so there's nothing to submit changes to. Visibility and join
        policy aren't shown because the league response doesn't include them.
      </p>
    </div>
  )
}
