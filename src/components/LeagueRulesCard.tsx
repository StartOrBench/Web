import { Info, ListOrdered, Scale } from 'lucide-react'
import type { FantasyLeague } from '@/lib/api'
import SectionCard from '@/components/ui/SectionCard'
import {
  SCORING_LABELS,
  parseRulesetV1,
  rosterFormatLabel,
  scoringPresetOf,
  startersCount,
  startingSlots,
} from '@/lib/leagueRules'

/**
 * Renders a league's ruleset. The rules are read-only for now: the backend's
 * `PUT /fantasy/leagues/update/{leagueId}` is still a stub and its request body
 * (`RulesetDto`) has no fields, so there is nothing to submit an edit to yet.
 */
export default function LeagueRulesCard({ league }: { league: FantasyLeague }) {
  const rules = parseRulesetV1(league.leagueRules)

  if (!rules) {
    return (
      <SectionCard
        title="League Rules"
        description="Scoring and roster configuration."
        icon={Scale}
      >
        <div className="flex items-start gap-2 text-sm text-gray-400">
          <Info size={16} className="mt-0.5 flex-shrink-0 text-gray-500" />
          <p>
            {league.provider
              ? `This league was imported from ${league.provider}, so its rules are stored in that provider's own format and aren't broken down here yet.`
              : "This league's rules aren't in a format this page can read yet."}
          </p>
        </div>
      </SectionCard>
    )
  }

  const slots = startingSlots(rules.roster)
  const starters = startersCount(rules.roster)
  const bench = Math.max(0, rules.roster.maxRosterSize - starters)

  return (
    <div className="space-y-6">
      <SectionCard
        title="Starting Lineup"
        description={`${starters} starters and ${bench} bench ${bench === 1 ? 'spot' : 'spots'} — ${rules.roster.maxRosterSize} roster spots in total.`}
        icon={ListOrdered}
        action={<Badge>{rosterFormatLabel(rules)}</Badge>}
      >
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {slots.map(({ label, count }) => (
            <div
              key={label}
              className="flex flex-col items-center justify-center gap-0.5 py-3 rounded-xl bg-gray-900 border border-gray-700"
            >
              <span className="text-xl font-bold text-white leading-none">
                {count}
              </span>
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
                {label}
              </span>
            </div>
          ))}
          <div className="flex flex-col items-center justify-center gap-0.5 py-3 rounded-xl bg-gray-900 border border-dashed border-gray-700">
            <span className="text-xl font-bold text-gray-400 leading-none">
              {bench}
            </span>
            <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
              Bench
            </span>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Scoring"
        description="How fantasy points are awarded in this league."
        icon={Scale}
        action={<Badge>{SCORING_LABELS[scoringPresetOf(rules)]}</Badge>}
      >
        <div className="divide-y divide-gray-700 rounded-xl overflow-hidden border border-gray-700">
          <RuleRow
            label="Points per reception"
            value={rules.scoring.receptionPoints.toString()}
          />
          <RuleRow
            label="Passing yards per point"
            value={rules.scoring.passingYardsPerPoint.toString()}
          />
        </div>
      </SectionCard>
    </div>
  )
}

function RuleRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-gray-900">
      <span className="text-sm text-gray-400">{label}</span>
      <span className="text-sm font-semibold text-white">{value}</span>
    </div>
  )
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold text-green-400 bg-green-600/10 border border-green-600/40">
      {children}
    </span>
  )
}
