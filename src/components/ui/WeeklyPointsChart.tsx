import { useState } from 'react'

import type { PlayerTrend, TrendWeek } from '@/hooks/usePlayerTrend'
import { DIVIDER, META_MUTED, STAT_LABEL, TEAM_LABEL } from '@/components/ui/cardTheme'
import { cn } from '@/lib/utils'

// ─── Geometry ─────────────────────────────────────────────────────────────────

// The card is 380px wide with 20px padding, so the plot is 340 units across and
// the viewBox maps 1:1 to pixels at the card's natural size.
const W = 340
const PAD_TOP = 14 // headroom for the value label above the tallest bar
const PLOT_H = 76
const AXIS_H = 14 // the week-number band, inside the viewBox rather than clipped
const H = PAD_TOP + PLOT_H + AXIS_H
const BASELINE = PAD_TOP + PLOT_H

const MAX_BAR_W = 24
const GAP = 2 // surface gap between neighbouring bars — never a stroke
const CORNER = 4

/** A column with a rounded top and square feet on the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(CORNER, w / 2, h)
  const bottom = y + h
  return (
    `M ${x} ${bottom} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} ` +
    `L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${bottom} Z`
  )
}

// ─── Slots ────────────────────────────────────────────────────────────────────

interface Slot {
  week: number
  points: number | null
  opponent: string | null
  /** No row at all for the week — a bye, as opposed to a row with no points. */
  bye: boolean
}

/**
 * One slot per week between the first and last the player appears in, so a bye —
 * which is simply a missing row — leaves a hole instead of the weeks either side
 * of it closing up and reading as consecutive games.
 */
function toSlots(weeks: Array<TrendWeek>): Array<Slot> {
  const byWeek = new Map(weeks.map((week) => [week.week, week]))
  const first = weeks[0].week
  const last = weeks[weeks.length - 1].week

  const slots: Array<Slot> = []
  for (let week = first; week <= last; week++) {
    const entry = byWeek.get(week)
    slots.push({
      week,
      points: entry?.points ?? null,
      opponent: entry?.opponent ?? null,
      bye: entry === undefined,
    })
  }
  return slots
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  trend: PlayerTrend
  /** The card's team accent — the single series' colour. */
  accent: string
  className?: string
}

/**
 * Week-by-week fantasy points for one player, with their season average as a
 * reference line.
 *
 * One series, so there's no legend — the heading says what's plotted. Only the
 * best week is labelled directly; the rest are in the hover tooltip and, so the
 * tooltip never *gates* a value, in a screen-reader table underneath.
 *
 * A week the player didn't score in draws as a baseline tick rather than a
 * zero-height bar: not playing and playing for nothing are different facts, and
 * the tooltip names which one it was.
 */
export default function WeeklyPointsChart({ trend, accent, className }: Props) {
  const [hovered, setHovered] = useState<number | null>(null)

  const { weeks, average, scoring, season } = trend
  if (weeks.length === 0) return null

  const slots = toSlots(weeks)
  const peak = Math.max(...slots.map((s) => s.points ?? 0), average ?? 0)
  const span = peak > 0 ? peak : 1

  const slotW = W / slots.length
  const barW = Math.min(MAX_BAR_W, Math.max(2, slotW - GAP))
  const y = (value: number) => PAD_TOP + (1 - value / span) * PLOT_H
  const slotX = (i: number) => i * slotW
  const barX = (i: number) => slotX(i) + (slotW - barW) / 2

  // The extreme is the one week worth labelling on the chart itself.
  const peakIndex = slots.reduce(
    (best, slot, i) => ((slot.points ?? -1) > (slots[best].points ?? -1) ? i : best),
    0,
  )
  const peakPoints = slots[peakIndex].points

  // Two-digit week numbers need ~10px; below that, label every other week rather
  // than letting them collide.
  const labelStride = slotW >= 15 ? 1 : 2

  const hoveredSlot = hovered != null ? slots[hovered] : null

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {/* ─── Heading — the "legend" a single series needs ─── */}
      <div className="font-archivo-narrow flex items-baseline justify-between text-[10px] font-semibold tracking-[0.14em] uppercase">
        <span style={{ color: STAT_LABEL }}>
          Weekly pts · {scoring}
          {season != null && ` · ${season}`}
        </span>
        {average != null && (
          <span className="flex items-center gap-1.5" style={{ color: STAT_LABEL }}>
            <svg width="12" height="4" aria-hidden>
              <line x1="0" y1="2" x2="12" y2="2" stroke={STAT_LABEL} strokeWidth="1" />
            </svg>
            Avg {average.toFixed(1)}
          </span>
        )}
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label={
            `Fantasy points by week, ${scoring} scoring` +
            (season != null ? `, ${season} season` : '') +
            (average != null ? `. Season average ${average.toFixed(1)}.` : '') +
            ' Every week is listed in the table below.'
          }
        >
          {/* Baseline — a solid hairline, one step off the card surface. */}
          <line x1={0} x2={W} y1={BASELINE} y2={BASELINE} stroke={DIVIDER} strokeWidth={1} />

          {slots.map((slot, i) => {
            if (slot.points == null) {
              // Bye or inactive: a tick on the baseline, not a zero-height bar.
              return (
                <rect
                  key={slot.week}
                  x={barX(i)}
                  y={BASELINE - 1}
                  width={barW}
                  height={1}
                  fill={DIVIDER}
                />
              )
            }
            const top = y(Math.max(slot.points, 0))
            // A played-but-blanked week still gets a sliver, so it reads as
            // played rather than missing.
            const height = Math.max(2, BASELINE - top)
            return (
              <path
                key={slot.week}
                d={barPath(barX(i), BASELINE - height, barW, height)}
                fill={accent}
                opacity={hovered == null || hovered === i ? 1 : 0.45}
              />
            )
          })}

          {/* Season average, above the bars so it stays readable across them. */}
          {average != null && average > 0 && (
            <line
              x1={0}
              x2={W}
              y1={y(average)}
              y2={y(average)}
              stroke={STAT_LABEL}
              strokeWidth={1}
              opacity={0.75}
            />
          )}

          {/* The one direct label: the best week. */}
          {peakPoints != null && peakPoints > 0 && (
            <text
              x={barX(peakIndex) + barW / 2}
              y={y(peakPoints) - 4}
              textAnchor="middle"
              className="font-archivo-narrow text-[9px] font-bold"
              fill={TEAM_LABEL}
            >
              {peakPoints.toFixed(1)}
            </text>
          )}

          {/* Week numbers. */}
          {slots.map((slot, i) =>
            i % labelStride === 0 || hovered === i ? (
              <text
                key={slot.week}
                x={slotX(i) + slotW / 2}
                y={H - 3}
                textAnchor="middle"
                className="font-archivo-narrow text-[8px] font-semibold tabular-nums"
                fill={hovered === i ? TEAM_LABEL : META_MUTED}
              >
                {slot.week}
              </text>
            ) : null,
          )}

          {/* Hit areas: full-height so the target is far taller than the bar. */}
          {slots.map((slot, i) => (
            <rect
              key={slot.week}
              x={slotX(i)}
              y={0}
              width={slotW}
              height={H}
              fill="transparent"
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}
        </svg>

        {hoveredSlot && (
          <div
            className="pointer-events-none absolute -top-1 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap px-2 py-1 text-[10px]"
            // Clamped to the plot so a first- or last-week tooltip can't hang off
            // the card's edge.
            style={{
              left: `${Math.min(88, Math.max(12, ((slotX(hovered as number) + slotW / 2) / W) * 100))}%`,
              backgroundColor: '#000000',
              color: TEAM_LABEL,
              border: `1px solid ${DIVIDER}`,
            }}
          >
            <span
              className="font-archivo-narrow font-semibold tracking-[0.1em] uppercase"
              style={{ color: META_MUTED }}
            >
              Wk {hoveredSlot.week}
              {hoveredSlot.opponent && ` · ${hoveredSlot.opponent}`}
            </span>
            <span className="font-archivo ml-1.5 font-bold tabular-nums">
              {hoveredSlot.points != null
                ? hoveredSlot.points.toFixed(1)
                : hoveredSlot.bye
                  ? 'Bye'
                  : 'Did not play'}
            </span>
          </div>
        )}
      </div>

      {/* The table twin: same numbers, no hover and no colour required. */}
      <table className="sr-only">
        <caption>Fantasy points by week ({scoring})</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">Opponent</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={slot.week}>
              <th scope="row">{slot.week}</th>
              <td>{slot.opponent ?? (slot.bye ? 'Bye' : 'Unknown')}</td>
              <td>
                {slot.points != null
                  ? slot.points.toFixed(1)
                  : slot.bye
                    ? 'Bye'
                    : 'Did not play'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
