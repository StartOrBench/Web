import { createFileRoute } from '@tanstack/react-router'
import { CalendarDays, Layers, Users } from 'lucide-react'
import type { FantasyLeague } from '@/lib/api'
import LeaguePageShell from '@/components/LeaguePageShell'
import LeagueRulesCard from '@/components/LeagueRulesCard'
import StatCard from '@/components/ui/StatCard'
import {
  SCORING_LABELS,
  parseRulesetV1,
  scoringPresetOf,
} from '@/lib/leagueRules'

export const Route = createFileRoute('/leagues/$leagueId/')({
  component: LeagueDetailPage,
})

function LeagueDetailPage() {
  const { leagueId } = Route.useParams()

  return (
    <LeaguePageShell leagueId={Number(leagueId)} active="overview">
      {(league) => <LeagueOverview league={league} />}
    </LeaguePageShell>
  )
}

function LeagueOverview({ league }: { league: FantasyLeague }) {
  const rules = parseRulesetV1(league.leagueRules)
  const scoring = rules ? SCORING_LABELS[scoringPresetOf(rules)] : '—'

  return (
    <div className="space-y-6">
      {/* ── At-a-glance tiles ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Teams" value={league.numTeams} icon={Users} />
        <StatCard label="Roster Size" value={league.rosterSize} icon={Layers} />
        <StatCard label="Scoring" value={scoring} icon={CalendarDays} />
      </div>

      {/* ── Rules breakdown ── */}
      <LeagueRulesCard league={league} />

      {/* ── Provenance ── */}
      <p className="text-xs text-gray-600 text-center">
        League #{league.leagueId}
        {league.createdAt &&
          ` · created ${new Date(league.createdAt).toLocaleDateString()}`}
      </p>
    </div>
  )
}
