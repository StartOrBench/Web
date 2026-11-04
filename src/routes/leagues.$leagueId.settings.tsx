import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import type { FantasyLeague, LeagueInvite } from '@/lib/api'
import {
  clearLeagueJoinCode,
  createLeagueJoinCode,
  getLeagueInvites,
  getLeagueJoinCode,
  revokeLeagueInvite,
  sendLeagueInvite,
} from '@/lib/api'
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

      <JoinCodeCard league={league} />
      <InviteManagers league={league} />
      <LeagueMembers league={league} />
      <LeagueDetails league={league} />
      <LeagueRulesCard league={league} />

      <NotBackedNotice />
    </div>
  )
}

// ── Join code ─────────────────────────────────────────────────────────────────

function JoinCodeCard({ league }: { league: FantasyLeague }) {
  const [code, setCode] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getLeagueJoinCode(league.leagueId).then((joinCode) => {
      if (!cancelled) {
        setCode(joinCode)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [league.leagueId])

  async function handleGenerate() {
    setWorking(true)
    setError(null)
    const result = await createLeagueJoinCode(league.leagueId)
    setWorking(false)
    if (result.ok) {
      setCode(result.joinCode)
      setCopied(false)
    } else {
      setError(result.error)
    }
  }

  async function handleDisable() {
    setWorking(true)
    setError(null)
    const result = await clearLeagueJoinCode(league.leagueId)
    setWorking(false)
    if (result.ok) {
      setCode(null)
    } else {
      setError(result.error)
    }
  }

  async function handleCopy() {
    if (!code) return
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <SectionCard
      title="Invite Code"
      description="Share a code that lets anyone holding it join instantly — no approval needed."
      icon={KeyRound}
    >
      {loading ? (
        <Loader2 size={18} className="animate-spin text-gray-500" />
      ) : code ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <code className="flex-1 px-4 py-2.5 bg-gray-900 border border-gray-600 rounded-lg text-white text-lg font-mono tracking-widest text-center sm:text-left">
            {code}
          </code>
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              onClick={handleGenerate}
              disabled={working}
              title="Generate a new code; the old one stops working"
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-600 disabled:opacity-40 rounded-lg transition-colors"
            >
              <RefreshCw size={15} className={working ? 'animate-spin' : ''} />
              Rotate
            </button>
            <button
              onClick={handleDisable}
              disabled={working}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-red-300 hover:text-white bg-gray-800 hover:bg-red-900/60 border border-gray-600 disabled:opacity-40 rounded-lg transition-colors"
            >
              <X size={15} />
              Disable
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={handleGenerate}
          disabled={working}
          className="flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 rounded-lg transition-colors"
        >
          {working ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <KeyRound size={15} />
          )}
          Generate a code
        </button>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-sm text-amber-300 mt-3"
        >
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
          {error}
        </p>
      )}
    </SectionCard>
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
  const [invites, setInvites] = useState<Array<LeagueInvite>>([])
  const [invitesLoading, setInvitesLoading] = useState(true)
  const [revoking, setRevoking] = useState<string | null>(null)

  const trimmed = email.trim()
  // Deliberately loose — the server is the real authority on what's valid.
  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)

  async function loadInvites() {
    setInvitesLoading(true)
    setInvites(await getLeagueInvites(league.leagueId))
    setInvitesLoading(false)
  }

  useEffect(() => {
    loadInvites()
  }, [league.leagueId])

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault()
    if (!looksLikeEmail) return

    setState({ status: 'sending' })
    const result = await sendLeagueInvite(league.leagueId, trimmed)

    if (result.ok) {
      setState({ status: 'sent' })
      setEmail('')
      setInvites((prev) => [result.invite, ...prev])
    } else {
      setState({ status: 'failed', message: result.error })
    }
  }

  async function handleRevoke(inviteId: string) {
    setRevoking(inviteId)
    const result = await revokeLeagueInvite(league.leagueId, inviteId)
    setRevoking(null)
    if (result.ok) {
      setInvites((prev) =>
        prev.map((invite) =>
          invite.inviteId === inviteId
            ? { ...invite, status: 'REVOKED' }
            : invite,
        ),
      )
    }
  }

  return (
    <SectionCard
      title="Invite Managers"
      description={`Send an invite to an existing account to join ${league.leagueName}.`}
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

      {!invitesLoading && invites.length > 0 && (
        <div className="mt-5 pt-4 border-t border-gray-700 space-y-2">
          {invites.map((invite) => (
            <div
              key={invite.inviteId}
              className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-gray-900"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {invite.invitedUsername}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <InviteStatusBadge status={invite.status} />
                {invite.status === 'PENDING' && (
                  <button
                    onClick={() => handleRevoke(invite.inviteId)}
                    disabled={revoking === invite.inviteId}
                    className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-400 hover:text-red-300 hover:bg-red-900/40 rounded-md transition-colors disabled:opacity-40"
                  >
                    {revoking === invite.inviteId ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <X size={13} />
                    )}
                    Revoke
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

function InviteStatusBadge({ status }: { status: LeagueInvite['status'] }) {
  const styles: Record<LeagueInvite['status'], string> = {
    PENDING: 'bg-amber-900/50 text-amber-300',
    ACCEPTED: 'bg-green-900/50 text-green-300',
    DECLINED: 'bg-gray-700 text-gray-300',
    REVOKED: 'bg-gray-700 text-gray-400',
  }
  const icons: Record<LeagueInvite['status'], typeof Clock> = {
    PENDING: Clock,
    ACCEPTED: CheckCircle2,
    DECLINED: XCircle,
    REVOKED: XCircle,
  }
  const Icon = icons[status]

  return (
    <span
      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${styles[status]}`}
    >
      <Icon size={11} />
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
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
