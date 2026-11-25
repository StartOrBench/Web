import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  History,
  ListOrdered,
  Loader2,
  Settings,
  Trophy,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { FantasyLeague } from '@/lib/api'
import { getFantasyLeagueById } from '@/lib/api'

// Shared chrome for the league pages: loads the league once, handles the
// loading / not-found / error states, and renders the header and tab bar so
// /leagues/$leagueId and /leagues/$leagueId/settings stay visually identical.

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; league: FantasyLeague }
  | { status: 'missing' }
  | { status: 'error' }

export default function LeaguePageShell({
  leagueId,
  active,
  children,
}: {
  leagueId: number
  active: 'overview' | 'draft' | 'history' | 'settings'
  children: (league: FantasyLeague) => ReactNode
}) {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    if (!Number.isInteger(leagueId) || leagueId <= 0) {
      setState({ status: 'missing' })
      return
    }

    setState({ status: 'loading' })
    getFantasyLeagueById(leagueId)
      .then((league) => {
        if (cancelled) return
        // getFantasyLeagueById collapses both 404 and transport failures to
        // null, so this reads as "not found" either way.
        setState(league ? { status: 'ready', league } : { status: 'missing' })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })

    return () => {
      cancelled = true
    }
  }, [leagueId])

  if (state.status === 'loading') {
    return (
      <PageFrame>
        <div className="flex items-center justify-center gap-2 py-24 text-gray-400">
          <Loader2 size={18} className="animate-spin" />
          <span className="text-sm">Loading league…</span>
        </div>
      </PageFrame>
    )
  }

  if (state.status !== 'ready') {
    return (
      <PageFrame>
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-red-950/60 border-2 border-red-800 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={24} className="text-red-400" />
          </div>
          <h2 className="text-lg font-bold text-white mb-1">
            {state.status === 'missing'
              ? 'League not found'
              : 'Something went wrong'}
          </h2>
          <p className="text-sm text-gray-400 mb-6">
            {state.status === 'missing'
              ? `We couldn't find a league with ID ${leagueId}. It may have been deleted, or you may not have access to it.`
              : 'The league could not be loaded. Please try again.'}
          </p>
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
          >
            <ArrowLeft size={16} />
            Back to Profile
          </Link>
        </div>
      </PageFrame>
    )
  }

  const { league } = state

  return (
    <PageFrame>
      {/* ── League header ── */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="min-w-0">
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-300 transition-colors mb-2"
          >
            <ArrowLeft size={13} />
            My Leagues
          </Link>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2 truncate">
            <Trophy size={22} className="text-green-400 flex-shrink-0" />
            <span className="truncate">{league.leagueName}</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            {league.season} season
            {league.provider
              ? ` · imported from ${league.provider}`
              : ' · created on StartorBench'}
          </p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex items-center gap-1 border-b border-gray-700 mb-6">
        <TabLink
          to="/leagues/$leagueId"
          leagueId={league.leagueId}
          label="Overview"
          icon={Trophy}
          active={active === 'overview'}
        />
        <TabLink
          to="/leagues/$leagueId/draft"
          leagueId={league.leagueId}
          label="Draft"
          icon={ListOrdered}
          active={active === 'draft'}
        />
        <TabLink
          to="/leagues/$leagueId/history"
          leagueId={league.leagueId}
          label="History"
          icon={History}
          active={active === 'history'}
        />
        <TabLink
          to="/leagues/$leagueId/settings"
          leagueId={league.leagueId}
          label="Settings"
          icon={Settings}
          active={active === 'settings'}
        />
      </div>

      {children(league)}
    </PageFrame>
  )
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-950 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">{children}</div>
    </div>
  )
}

function TabLink({
  to,
  leagueId,
  label,
  icon: Icon,
  active,
}: {
  to:
    | '/leagues/$leagueId'
    | '/leagues/$leagueId/draft'
    | '/leagues/$leagueId/history'
    | '/leagues/$leagueId/settings'
  leagueId: number
  label: string
  icon: typeof Trophy
  active: boolean
}) {
  return (
    <Link
      to={to}
      params={{ leagueId: String(leagueId) }}
      className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
        active
          ? 'border-green-500 text-green-400'
          : 'border-transparent text-gray-400 hover:text-gray-200'
      }`}
    >
      <Icon size={15} />
      {label}
    </Link>
  )
}
