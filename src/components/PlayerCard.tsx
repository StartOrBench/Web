import { useState } from 'react'
import { User } from 'lucide-react'

import type { PlayerCardData } from '@/hooks/usePlayerCard'
import type { PlayerTrend } from '@/hooks/usePlayerTrend'
import InjuryBadge from '@/components/ui/InjuryBadge'
import WeeklyPointsChart from '@/components/ui/WeeklyPointsChart'
import {
  CARD_BG,
  DIVIDER,
  META_MUTED,
  STAT_LABEL,
  TEAM_LABEL,
} from '@/components/ui/cardTheme'
import { cn } from '@/lib/utils'

// The "Broadcast" player card from design_handoff_player_card (option 1b).
// Fidelity is high, so the design's literal tokens are kept as literals (in
// `cardTheme`) rather than mapped onto the app's zinc theme — this card is
// deliberately its own visual object, themed off the player's team instead of
// the app palette.

// ─── Contrast ─────────────────────────────────────────────────────────────────

function luminance(hex: string): number {
  const h = hex.replace('#', '')
  if (h.length !== 6) return 0
  const r = parseInt(h.slice(0, 2), 16) / 255
  const g = parseInt(h.slice(2, 4), 16) / 255
  const b = parseInt(h.slice(4, 6), 16) / 255
  return 0.299 * r + 0.587 * g + 0.114 * b
}

/**
 * The position block sits on the team's secondary color, which the design sets
 * near-black text on. Teams whose secondary is itself dark (Dallas' navy, the
 * Raiders' silver-on-black) need the text flipped or the badge goes unreadable.
 */
function textOn(background: string): string {
  return luminance(background) >= 0.45 ? CARD_BG : '#FFFFFF'
}

/**
 * The gold accent in the design is Kansas City's secondary. For a team whose
 * secondary is too dark to read as an accent on the near-black card, the
 * primary stands in.
 */
function accentColor(primary: string, secondary: string): string {
  if (luminance(secondary) >= 0.3) return secondary
  if (luminance(primary) >= 0.3) return primary
  return '#F4F1EC'
}

// ─── Headshot ─────────────────────────────────────────────────────────────────

function Hero({
  src,
  alt,
  primary,
}: {
  src: string
  alt: string
  primary: string
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    // Design's suggested fallback: team primary behind a silhouette.
    return (
      <div className="absolute inset-0 flex items-end justify-center">
        <User
          size={220}
          strokeWidth={1}
          className="translate-y-6 text-white/20"
          aria-hidden
        />
        <span className="sr-only">{alt}</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      // The NFL headshots are head-and-shoulders crops, so `cover` anchored to
      // the top fills the hero without cutting the face off.
      className="absolute inset-0 h-full w-full object-cover object-top"
      style={{ backgroundColor: primary }}
      onError={() => setFailed(true)}
    />
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────

interface Props {
  player: PlayerCardData
  /**
   * Week-by-week scoring, shown under the season line. Optional because the card
   * is also rendered where there's nothing to fetch it for (a team defense) and
   * because it arrives on its own request — the card paints without waiting.
   */
  trend?: PlayerTrend | null
  className?: string
}

export default function PlayerCard({ player, trend, className }: Props) {
  const {
    firstName,
    lastName,
    number,
    position,
    teamName,
    teamPrimary,
    teamSecondary,
    headshotUrl,
    season,
    scoring,
    posRank,
    games,
    stats,
    injuryStatus,
  } = player

  const accent = accentColor(teamPrimary, teamSecondary)
  const fullName = [firstName, lastName].filter(Boolean).join(' ')

  // The design's right-hand meta slot is the positional rank, which the API
  // can't supply. Games played is the honest stand-in: it's the denominator
  // behind the per-game cells right below it.
  const rankSlot =
    posRank ?? (games != null ? `${games} ${games === 1 ? 'game' : 'games'}` : null)

  return (
    <article
      className={cn(
        'flex w-[380px] max-w-full flex-col overflow-hidden rounded-none',
        className,
      )}
      style={{
        backgroundColor: CARD_BG,
        boxShadow: '0 18px 40px -26px rgba(20,17,15,0.7)',
      }}
      aria-label={`${fullName} player card`}
    >
      {/* ─── Hero ─── */}
      <div
        className="relative h-[342px] shrink-0"
        style={{ backgroundColor: teamPrimary }}
      >
        <Hero src={headshotUrl} alt={fullName} primary={teamPrimary} />

        {/* Team / position badge */}
        <div className="pointer-events-none absolute top-0 right-0 flex flex-col items-end">
          {position && (
            <div
              className="font-archivo-narrow px-[14px] pt-[10px] pb-[8px] text-[34px] leading-none font-bold tracking-[0.02em]"
              style={{ backgroundColor: teamSecondary, color: textOn(teamSecondary) }}
            >
              {position.toUpperCase()}
            </div>
          )}
          {teamName && (
            <div
              className="font-archivo-narrow px-[14px] py-[7px] text-[15px] font-semibold tracking-[0.1em] uppercase"
              style={{ backgroundColor: CARD_BG, color: TEAM_LABEL }}
            >
              {teamName}
            </div>
          )}
        </div>

        {/* Name overlay */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-5 pt-[70px] pb-4"
          style={{
            backgroundImage:
              'linear-gradient(to top, rgba(20,17,15,0.95) 40%, rgba(20,17,15,0))',
          }}
        >
          <h2 className="font-archivo text-[34px] leading-[0.92] font-extrabold tracking-[-0.02em] text-white uppercase">
            {firstName}
            {lastName && (
              <>
                <br />
                {lastName}
              </>
            )}
          </h2>
          {number != null && (
            <span
              className="font-archivo-narrow text-[40px] leading-[0.8] font-bold"
              style={{ color: accent }}
            >
              {number}
            </span>
          )}
        </div>
      </div>

      {/* ─── Accent rule ─── */}
      {/* The design's rule is the team secondary; `accent` is that color unless
          it's too dark to register against the near-black card (the Raiders'
          black), in which case the rule would simply disappear. */}
      <div className="h-1 shrink-0" style={{ backgroundColor: accent }} />

      {/* ─── Meta row ─── */}
      <div className="font-archivo-narrow flex items-center justify-between px-5 pt-4 pb-2 text-[11px] font-semibold tracking-[0.18em] uppercase">
        <span style={{ color: META_MUTED }}>
          {season != null ? `${season} · ${scoring}` : scoring}
        </span>
        <div className="flex items-center gap-2">
          <span className="normal-case">
            <InjuryBadge status={injuryStatus} />
          </span>
          {rankSlot && <span style={{ color: accent }}>{rankSlot}</span>}
        </div>
      </div>

      {/* ─── Stats grid ─── */}
      <div className="grid grid-cols-3 gap-y-[18px] px-5 pt-1.5 pb-[22px]">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className={cn(
              'flex flex-col gap-1',
              // Columns 2 and 3 are separated by a rule; column 1 starts flush
              // with the card's 20px padding.
              i % 3 !== 0 && 'border-l pl-[14px]',
            )}
            style={i % 3 !== 0 ? { borderLeftColor: DIVIDER } : undefined}
          >
            <span
              className="font-archivo text-[32px] leading-none font-extrabold"
              // The last cell's value carries the accent.
              style={{ color: i === stats.length - 1 ? accent : '#FFFFFF' }}
            >
              {stat.value}
            </span>
            <span
              className="font-archivo-narrow text-[10px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: STAT_LABEL }}
            >
              {stat.label}
            </span>
          </div>
        ))}
      </div>

      {/* ─── Weekly trend ─── */}
      {/* The stats grid is the season in six numbers; this is the shape behind
          them, which is what decides a start-or-bench call. */}
      {trend && trend.weeks.length > 0 && (
        <>
          <div className="mx-5 h-px shrink-0" style={{ backgroundColor: DIVIDER }} />
          <WeeklyPointsChart trend={trend} accent={accent} className="px-5 pt-3 pb-[22px]" />
        </>
      )}
    </article>
  )
}
