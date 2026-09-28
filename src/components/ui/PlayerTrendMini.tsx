import { Minus, TrendingDown, TrendingUp } from 'lucide-react'

import type { PlayerTrend } from '@/hooks/usePlayerTrend'
import Sparkline from '@/components/ui/Sparkline'
import { RECENT_WEEKS } from '@/hooks/usePlayerTrend'
import { computeNflSeason } from '@/lib/nflWeek'
import { cn } from '@/lib/utils'

// ─── Direction ────────────────────────────────────────────────────────────────

// Colour here encodes direction, not identity: it rides the delta (and the end
// dot of the line), while the line itself stays de-emphasised. More points is
// unambiguously good in fantasy, so up is green in every case.
const directionStyles = {
  up: { icon: TrendingUp, color: 'text-green-400', word: 'trending up' },
  down: { icon: TrendingDown, color: 'text-red-400', word: 'trending down' },
  flat: { icon: Minus, color: 'text-gray-400', word: 'holding steady' },
}

function signed(value: number): string {
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  trend: PlayerTrend | null
  loading?: boolean
  /** How many of the most recent weeks the line covers. */
  weeks?: number
  /** Stroke class matching the surface behind it, for the end dot's ring. */
  surfaceClassName?: string
  className?: string
}

/**
 * A player's recent scoring shape and how it compares to their own season pace —
 * the compact form, for a roster row or a table cell.
 *
 * Both halves are needed: the line shows the shape (one huge week versus four
 * steady ones), the number says how big the move actually is, which a 20px-tall
 * line can't. The full week-by-week breakdown is on the player's card.
 */
export default function PlayerTrendMini({
  trend,
  loading = false,
  weeks = 6,
  surfaceClassName,
  className,
}: Props) {
  // A fixed footprint in every state, so a row doesn't reflow when the series
  // arrives and the table doesn't jump as rows load in.
  const frame = 'flex items-center gap-1.5 w-[104px] flex-shrink-0'

  if (loading && !trend) {
    return (
      <div className={cn(frame, className)} aria-hidden>
        <div className="h-[2px] w-[56px] rounded-full bg-gray-700" />
      </div>
    )
  }

  const recent = trend?.scored.slice(-weeks) ?? []
  const points = recent.map((w) => w.points as number)

  if (!trend || points.length === 0) {
    return (
      <div className={cn(frame, className)}>
        <span className="text-xs text-gray-600" title="No weekly scoring on record">
          —
        </span>
      </div>
    )
  }

  const { icon: Icon, color, word } = directionStyles[trend.direction]
  const isPastSeason = trend.season != null && trend.season !== computeNflSeason(new Date())
  const range =
    recent.length > 1 ? `weeks ${recent[0].week}–${recent[recent.length - 1].week}` : `week ${recent[0].week}`

  // Read by both the hover tooltip and the sparkline's screen-reader label, so
  // the shape is never the only way to get at what it means.
  const summary =
    trend.delta != null
      ? `${word}: last ${Math.min(RECENT_WEEKS, points.length)} weeks average ` +
        `${trend.recentAverage?.toFixed(1)} vs ${trend.average?.toFixed(1)} season average ` +
        `(${trend.scoring}${trend.season ? `, ${trend.season}` : ''})`
      : `One scored week so far: ${points[0].toFixed(1)} (${trend.scoring})`

  return (
    <div className={cn(frame, className)} title={summary}>
      <Sparkline
        points={points}
        baseline={trend.average}
        label={`Fantasy points, ${range} — ${summary}`}
        className="text-gray-500"
        dotClassName={color}
        surfaceClassName={surfaceClassName}
      />
      <div className="flex flex-col items-start leading-tight">
        {trend.delta != null ? (
          <span className={cn('flex items-center gap-0.5 text-xs font-semibold tabular-nums', color)}>
            <Icon size={12} aria-hidden />
            {signed(trend.delta)}
          </span>
        ) : (
          <span className="text-xs text-gray-500 tabular-nums">{points[0].toFixed(1)}</span>
        )}
        {/* Early in a season nobody has two games yet, so the series is last
            season's. Say so on the row rather than only in the tooltip. */}
        {isPastSeason && (
          <span className="text-[10px] text-gray-500 tabular-nums">{trend.season}</span>
        )}
      </div>
    </div>
  )
}
