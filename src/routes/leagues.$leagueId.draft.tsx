import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ListOrdered,
  Loader2,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Users,
} from 'lucide-react'

import type {
  AvailableDraftPlayer,
  Draft,
  DraftOrderEntry,
  DraftPick,
  DraftState,
  DraftType,
  FantasyLeague,
  FantasyTeamInfo,
  MakeDraftPickResult,
} from '@/lib/api'
import {
  createDraft,
  deleteDraft,
  getAvailableDraftPlayers,
  makeDraftPick,
  randomizeDraftOrder,
  setDraftOrder,
  startDraft,
} from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useDraftState } from '@/hooks/useDraftState'
import { useLeagueTeams } from '@/hooks/useLeagueTeams'
import LeaguePageShell from '@/components/LeaguePageShell'
import InjuryBadge from '@/components/ui/InjuryBadge'
import PositionBadge from '@/components/ui/PositionBadge'
import SectionCard from '@/components/ui/SectionCard'
import TeamBadge from '@/components/ui/TeamBadge'

export const Route = createFileRoute('/leagues/$leagueId/draft')({
  component: DraftPage,
})

function DraftPage() {
  const { leagueId } = Route.useParams()

  return (
    <LeaguePageShell leagueId={Number(leagueId)} active="draft">
      {(league) => <DraftTab league={league} />}
    </LeaguePageShell>
  )
}

// ─── Orchestrator ──────────────────────────────────────────────────────────────

function DraftTab({ league }: { league: FantasyLeague }) {
  const { user } = useAuth()
  const { teams, loading: teamsLoading } = useLeagueTeams(league.leagueId)
  const {
    state,
    loading: stateLoading,
    refresh,
  } = useDraftState(league.leagueId)

  if (league.provider !== 'SOB') {
    return <ImportedLeagueNotice league={league} />
  }

  if (teamsLoading || stateLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-gray-400">
        <Loader2 size={20} className="animate-spin" />
        <span className="text-sm">Loading draft…</span>
      </div>
    )
  }

  const isCommissioner = !!user && league.commissionerId === user.id
  const myTeam = teams.find((t) => t.userId === user?.id) ?? null

  if (!state) {
    return (
      <DraftSetupPanel
        league={league}
        isCommissioner={isCommissioner}
        onCreated={refresh}
      />
    )
  }

  if (state.draft.status === 'NOT_STARTED') {
    return (
      <DraftLobby
        league={league}
        state={state}
        teams={teams}
        isCommissioner={isCommissioner}
        onChanged={refresh}
      />
    )
  }

  return (
    <DraftBoard
      league={league}
      state={state}
      myTeamId={myTeam?.userTeamId ?? null}
      isCommissioner={isCommissioner}
      onChanged={refresh}
    />
  )
}

function ImportedLeagueNotice({ league }: { league: FantasyLeague }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <ListOrdered size={32} className="text-gray-600" />
      <h2 className="text-lg font-bold text-white">
        Drafts aren't available here
      </h2>
      <p className="max-w-sm text-sm text-gray-400">
        {league.leagueName} is synced from an import, so its draft happens on
        its original provider instead.
      </p>
    </div>
  )
}

// ─── No draft yet ───────────────────────────────────────────────────────────────

function DraftSetupPanel({
  league,
  isCommissioner,
  onCreated,
}: {
  league: FantasyLeague
  isCommissioner: boolean
  onCreated: () => void
}) {
  const [draftType, setDraftType] = useState<DraftType>('SNAKE')
  const [scheduledAt, setScheduledAt] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isCommissioner) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <ListOrdered size={32} className="text-gray-600" />
        <h2 className="text-lg font-bold text-white">No draft yet</h2>
        <p className="max-w-sm text-sm text-gray-400">
          The commissioner hasn't set up this league's draft yet. Check back
          once they have.
        </p>
      </div>
    )
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    setCreating(true)
    setError(null)
    const result = await createDraft(league.leagueId, {
      draftType,
      scheduledAt: scheduledAt
        ? new Date(scheduledAt).toISOString()
        : undefined,
    })
    setCreating(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onCreated()
  }

  return (
    <SectionCard
      title="Set Up the Draft"
      description={`One round per roster spot — ${league.rosterSize} rounds for ${league.leagueName}.`}
      icon={ListOrdered}
    >
      <form onSubmit={handleCreate} className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-medium text-gray-300">Draft type</p>
          <div className="flex gap-2">
            {(['SNAKE', 'LINEAR'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setDraftType(type)}
                className={`flex-1 rounded-lg border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                  draftType === type
                    ? 'border-green-500 bg-green-950/40 text-green-300'
                    : 'border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-600'
                }`}
              >
                {type === 'SNAKE' ? 'Snake' : 'Linear'}
                <p className="mt-1 text-xs font-normal text-gray-500">
                  {type === 'SNAKE'
                    ? 'Order reverses every round'
                    : 'Same order every round'}
                </p>
              </button>
            ))}
          </div>
        </div>
        <div>
          <label
            htmlFor="scheduledAt"
            className="mb-2 block text-sm font-medium text-gray-300"
          >
            Scheduled for{' '}
            <span className="text-gray-500">
              (optional, informational only)
            </span>
          </label>
          <input
            id="scheduledAt"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className="w-full rounded-lg border border-gray-600 bg-gray-900 px-3 py-2 text-sm text-white focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
          />
        </div>
        {error && <p className="text-sm text-amber-300">{error}</p>}
        <button
          type="submit"
          disabled={creating}
          className="flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {creating ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Plus size={15} />
          )}
          Create Draft
        </button>
      </form>
    </SectionCard>
  )
}

// ─── Lobby (draft created, not started) ─────────────────────────────────────────

function DraftLobby({
  league,
  state,
  teams,
  isCommissioner,
  onChanged,
}: {
  league: FantasyLeague
  state: DraftState
  teams: Array<FantasyTeamInfo>
  isCommissioner: boolean
  onChanged: () => void
}) {
  return (
    <div className="space-y-6">
      <DraftInfoCard draft={state.draft} />
      <OrderPanel
        league={league}
        teams={teams}
        order={state.order}
        isCommissioner={isCommissioner}
        onChanged={onChanged}
      />
      {isCommissioner ? (
        <>
          <StartPanel
            league={league}
            order={state.order}
            teams={teams}
            onChanged={onChanged}
          />
          <DangerZone league={league} onChanged={onChanged} />
        </>
      ) : (
        <p className="text-center text-sm text-gray-500">
          Waiting for the commissioner to start the draft.
        </p>
      )}
    </div>
  )
}

function DraftInfoCard({ draft }: { draft: Draft }) {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Type', value: draft.draftType === 'SNAKE' ? 'Snake' : 'Linear' },
    { label: 'Rounds', value: String(draft.rounds) },
    {
      label: 'Scheduled',
      value: draft.scheduledAt
        ? new Date(draft.scheduledAt).toLocaleString()
        : 'Not scheduled',
    },
  ]

  return (
    <SectionCard
      title="Draft"
      description="Set the pick order, then start when everyone's ready."
      icon={ListOrdered}
    >
      <div className="divide-y divide-gray-700 overflow-hidden rounded-xl border border-gray-700">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex items-center justify-between bg-gray-900 px-4 py-3"
          >
            <span className="text-sm text-gray-400">{label}</span>
            <span className="text-sm font-semibold text-white">{value}</span>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

function OrderPanel({
  league,
  teams,
  order,
  isCommissioner,
  onChanged,
}: {
  league: FantasyLeague
  teams: Array<FantasyTeamInfo>
  order: Array<DraftOrderEntry>
  isCommissioner: boolean
  onChanged: () => void
}) {
  const teamLookup = new Map(teams.map((t) => [t.userTeamId, t]))
  const savedIds = order.map((o) => o.teamId)
  const teamIds = teams.map((t) => t.userTeamId)
  const defaultOrder = savedIds.length > 0 ? savedIds : teamIds

  const [localIds, setLocalIds] = useState<Array<string>>(defaultOrder)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Resync only when the *set* of ids actually changes (a save round-trip, teams
  // joining/leaving) — not on every 3s poll tick, which would otherwise wipe out
  // an in-progress reorder the commissioner hasn't saved yet.
  useEffect(() => {
    setLocalIds(savedIds.length > 0 ? savedIds : teamIds)
  }, [savedIds.join(','), teamIds.join(',')])

  const dirty = localIds.join(',') !== defaultOrder.join(',')

  function move(index: number, dir: -1 | 1) {
    const target = index + dir
    if (target < 0 || target >= localIds.length) return
    const next = [...localIds]
    ;[next[index], next[target]] = [next[target], next[index]]
    setLocalIds(next)
  }

  async function save() {
    setSaving(true)
    setError(null)
    const result = await setDraftOrder(league.leagueId, localIds)
    setSaving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onChanged()
  }

  async function randomize() {
    setSaving(true)
    setError(null)
    const result = await randomizeDraftOrder(league.leagueId)
    setSaving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setLocalIds(result.order.map((o) => o.teamId))
    onChanged()
  }

  return (
    <SectionCard
      title="Pick Order"
      description="First round runs top to bottom; a snake draft reverses it every round after."
      icon={Shuffle}
      action={
        isCommissioner && (
          <button
            onClick={randomize}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-lg border border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-300 transition-colors hover:bg-gray-800 disabled:opacity-40"
          >
            <Shuffle size={13} />
            Randomize
          </button>
        )
      }
    >
      {teams.length === 0 ? (
        <p className="text-sm text-gray-500">No teams yet.</p>
      ) : (
        <ol className="space-y-1.5">
          {localIds.map((teamId, i) => {
            const team = teamLookup.get(teamId)
            return (
              <li
                key={teamId}
                className="flex items-center gap-3 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2"
              >
                <span className="w-6 text-sm font-bold text-gray-500">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {team?.teamName ?? 'Unknown team'}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {team?.ownerName}
                  </p>
                </div>
                {isCommissioner && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      aria-label="Move up"
                      className="rounded p-1 text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-30"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      disabled={i === localIds.length - 1}
                      aria-label="Move down"
                      className="rounded p-1 text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-30"
                    >
                      <ChevronDown size={14} />
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {error && <p className="mt-3 text-sm text-amber-300">{error}</p>}

      {isCommissioner && (
        <button
          onClick={save}
          disabled={!dirty || saving}
          className="mt-4 flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Check size={14} />
          )}
          Save Order
        </button>
      )}
    </SectionCard>
  )
}

function StartPanel({
  league,
  order,
  teams,
  onChanged,
}: {
  league: FantasyLeague
  order: Array<DraftOrderEntry>
  teams: Array<FantasyTeamInfo>
  onChanged: () => void
}) {
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const full = teams.length === league.numTeams
  const even = league.numTeams >= 2 && league.numTeams % 2 === 0
  const orderSet = teams.length > 0 && order.length === teams.length

  const blockers: Array<string> = []
  if (!full)
    blockers.push(`Needs all ${league.numTeams} teams (has ${teams.length}).`)
  if (!even)
    blockers.push(
      'Needs an even number of teams, at least 2, to play a season.',
    )
  if (!orderSet) blockers.push('Set the pick order for every team above first.')

  async function handleStart() {
    setStarting(true)
    setError(null)
    const result = await startDraft(league.leagueId)
    setStarting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onChanged()
  }

  return (
    <SectionCard
      title="Start the Draft"
      description="Creates every pick and puts the first team on the clock. This can't be undone."
      icon={Play}
    >
      {blockers.length > 0 ? (
        <ul className="space-y-1.5 text-sm text-amber-300">
          {blockers.map((b) => (
            <li key={b} className="flex items-start gap-2">
              <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
              {b}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-gray-400">
          Everything's ready. Once you start, the order locks in.
        </p>
      )}
      {error && <p className="mt-2 text-sm text-amber-300">{error}</p>}
      <button
        onClick={handleStart}
        disabled={blockers.length > 0 || starting}
        className="mt-4 flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {starting ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <Play size={15} />
        )}
        Start Draft
      </button>
    </SectionCard>
  )
}

function DangerZone({
  league,
  onChanged,
}: {
  league: FantasyLeague
  onChanged: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    setDeleting(true)
    setError(null)
    const result = await deleteDraft(league.leagueId)
    setDeleting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onChanged()
  }

  return (
    <SectionCard
      title="Delete Draft"
      description="Removes this draft so you can recreate it with a different type or order."
      icon={Trash2}
    >
      {error && <p className="mb-3 text-sm text-amber-300">{error}</p>}
      {confirming ? (
        <div className="flex items-center gap-2">
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-40"
          >
            {deleting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            Confirm Delete
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="rounded-lg border border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-300 transition-colors hover:bg-gray-800"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirming(true)}
          className="flex items-center gap-1.5 rounded-lg border border-red-800 px-3 py-1.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-950/40"
        >
          <Trash2 size={14} />
          Delete Draft
        </button>
      )}
    </SectionCard>
  )
}

// ─── Board (in progress / completed) ────────────────────────────────────────────

function DraftBoard({
  league,
  state,
  myTeamId,
  isCommissioner,
  onChanged,
}: {
  league: FantasyLeague
  state: DraftState
  myTeamId: string | null
  isCommissioner: boolean
  onChanged: () => void
}) {
  const inProgress = state.draft.status === 'IN_PROGRESS'
  const canPick =
    inProgress &&
    !!state.currentPick &&
    (state.currentPick.teamId === myTeamId || isCommissioner)

  async function handlePick(asset: {
    playerId?: string
    defId?: string
  }): Promise<MakeDraftPickResult> {
    const result = await makeDraftPick(league.leagueId, asset)
    if (result.ok) onChanged()
    return result
  }

  const totalPicks = state.draft.rounds * Math.max(state.order.length, 1)

  return (
    <div className="space-y-6">
      <OnTheClockBanner
        state={state}
        myTeamId={myTeamId}
        isCommissioner={isCommissioner}
      />

      {inProgress && (
        <AvailablePlayersPanel
          leagueId={league.leagueId}
          picksMadeCount={state.picks.length}
          canPick={canPick}
          onPick={handlePick}
        />
      )}

      <SectionCard
        title="Picks"
        description={`${state.picks.length} of ${totalPicks} made.`}
        icon={ListOrdered}
      >
        <PickHistory picks={state.picks} />
      </SectionCard>
    </div>
  )
}

function OnTheClockBanner({
  state,
  myTeamId,
  isCommissioner,
}: {
  state: DraftState
  myTeamId: string | null
  isCommissioner: boolean
}) {
  if (state.draft.status === 'COMPLETED') {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-green-800 bg-green-950/50 px-4 py-3 text-sm">
        <CheckCircle2 size={17} className="flex-shrink-0 text-green-400" />
        <p className="text-green-200">
          Draft complete — {state.picks.length} picks made over{' '}
          {state.draft.rounds} rounds.
        </p>
      </div>
    )
  }

  const current = state.currentPick
  if (!current) return null
  const mine = current.teamId === myTeamId

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        mine
          ? 'border-green-700 bg-green-950/50'
          : 'border-gray-700 bg-gray-800'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <Clock
          size={17}
          className={mine ? 'text-green-400' : 'text-gray-400'}
        />
        <span
          className={mine ? 'font-semibold text-green-200' : 'text-gray-300'}
        >
          {mine ? "You're on the clock" : `${current.teamName} is on the clock`}
          {!mine && isCommissioner && ' — pick for them below'}
        </span>
      </div>
      <span className="text-xs text-gray-500">
        Round {current.round} · Pick {current.pickNo}
      </span>
    </div>
  )
}

const POSITION_FILTERS = ['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'] as const
type PositionFilter = (typeof POSITION_FILTERS)[number]

function AvailablePlayersPanel({
  leagueId,
  picksMadeCount,
  canPick,
  onPick,
}: {
  leagueId: number
  picksMadeCount: number
  canPick: boolean
  onPick: (asset: {
    playerId?: string
    defId?: string
  }) => Promise<MakeDraftPickResult>
}) {
  const PAGE_SIZE = 25
  const [position, setPosition] = useState<PositionFilter>('ALL')
  const [players, setPlayers] = useState<Array<AvailableDraftPlayer>>([])
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [pickingKey, setPickingKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Refetch whenever the position filter changes, or picksMadeCount bumps — a pick
  // landing anywhere in the draft can take a player off this list.
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setPage(0)
    getAvailableDraftPlayers(
      leagueId,
      position === 'ALL' ? undefined : position,
      0,
      PAGE_SIZE,
    ).then((result) => {
      if (cancelled) return
      setPlayers(result)
      setHasMore(result.length === PAGE_SIZE)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [leagueId, position, picksMadeCount])

  async function loadMore() {
    setLoadingMore(true)
    const nextPage = page + 1
    const result = await getAvailableDraftPlayers(
      leagueId,
      position === 'ALL' ? undefined : position,
      nextPage,
      PAGE_SIZE,
    )
    setPlayers((prev) => [...prev, ...result])
    setHasMore(result.length === PAGE_SIZE)
    setPage(nextPage)
    setLoadingMore(false)
  }

  async function handlePick(p: AvailableDraftPlayer) {
    const key = p.playerId ?? p.defId ?? p.name
    setPickingKey(key)
    setError(null)
    const result = await onPick(
      p.playerId ? { playerId: p.playerId } : { defId: p.defId ?? undefined },
    )
    setPickingKey(null)
    if (!result.ok) setError(result.error)
  }

  return (
    <SectionCard
      title="Available Players"
      description={
        canPick
          ? "It's your pick — choose a player or defense below."
          : "Ranked by last season's fantasy points."
      }
      icon={Users}
    >
      <div className="mb-4 flex flex-wrap gap-1.5">
        {POSITION_FILTERS.map((p) => (
          <button
            key={p}
            onClick={() => setPosition(p)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              position === p
                ? 'border-green-500 bg-green-950/40 text-green-300'
                : 'border-gray-700 bg-gray-900 text-gray-400 hover:border-gray-600'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {error && <p className="mb-3 text-sm text-amber-300">{error}</p>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-gray-500">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Loading players…</span>
        </div>
      ) : players.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-600">
          No players left at this position.
        </p>
      ) : (
        <div className="max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
          {players.map((p) => {
            const key = p.playerId ?? p.defId ?? p.name
            const picking = pickingKey === key
            return (
              <div
                key={key}
                className="flex items-center gap-3 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2"
              >
                <TeamBadge teamKey={p.team} size={20} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-white">
                      {p.name}
                    </p>
                    <InjuryBadge status={p.injuryStatus} />
                  </div>
                  {p.lastSeasonPoints != null && (
                    <p className="text-xs text-gray-500">
                      {p.lastSeasonPoints.toFixed(1)} pts last season
                    </p>
                  )}
                </div>
                <PositionBadge position={p.position} />
                {canPick && (
                  <button
                    onClick={() => handlePick(p)}
                    disabled={pickingKey !== null}
                    className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {picking ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Plus size={13} />
                    )}
                    Draft
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {!loading && hasMore && (
        <button
          onClick={loadMore}
          disabled={loadingMore}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-700 px-3 py-2 text-sm text-gray-300 transition-colors hover:bg-gray-800 disabled:opacity-40"
        >
          {loadingMore && <Loader2 size={14} className="animate-spin" />}
          Load more
        </button>
      )}
    </SectionCard>
  )
}

function PickHistory({ picks }: { picks: Array<DraftPick> }) {
  if (picks.length === 0) {
    return <p className="text-sm text-gray-600">No picks yet.</p>
  }

  const reversed = [...picks].reverse()

  return (
    <div className="max-h-96 space-y-1 overflow-y-auto pr-1">
      {reversed.map((p) => (
        <div
          key={p.pickNo}
          className="flex items-center gap-3 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2"
        >
          <span className="w-12 flex-shrink-0 text-xs text-gray-500">
            R{p.round}.{String(p.pickNo).padStart(2, '0')}
          </span>
          <span className="flex-1 truncate text-sm text-white">
            {p.name ?? 'Unknown'}
          </span>
          {p.position && <PositionBadge position={p.position} />}
          <span className="w-32 flex-shrink-0 truncate text-right text-xs text-gray-500">
            {p.teamName}
          </span>
        </div>
      ))}
    </div>
  )
}
