import { cn } from '@/lib/utils'

interface Props {
  /** Points oldest-first. Fewer than two renders nothing — a line needs a shape. */
  points: Array<number>
  /** Season average, drawn as a hairline reference on the same scale. */
  baseline?: number | null
  width?: number
  height?: number
  /** Tailwind color class for the line — the de-emphasised channel. */
  className?: string
  /** Tailwind color class for the end dot, which carries the direction. */
  dotClassName?: string
  /**
   * Tailwind *stroke* class matching the surface behind the sparkline. The end
   * dot wears it as a ring so it stays legible where it sits on the line.
   */
  surfaceClassName?: string
  /** Spoken description — the shape is otherwise invisible to a screen reader. */
  label: string
}

/**
 * A micro line chart of one player's recent weeks.
 *
 * The y-scale starts at zero rather than the series minimum: min-to-max scaling
 * turns a flat 8-9-10 into a dramatic climb, and this sits next to a number that
 * already states the size of the move. Deliberately thinner than the 2px chart
 * line — at 20px tall it is a glyph beside a name, not a chart of its own.
 */
export default function Sparkline({
  points,
  baseline,
  width = 56,
  height = 20,
  className,
  dotClassName,
  surfaceClassName = 'stroke-gray-800',
  label,
}: Props) {
  if (points.length < 2) return null

  // Room for the end dot and its ring at either extreme of the range.
  const pad = 3
  const max = Math.max(...points, baseline ?? 0)
  const span = max > 0 ? max : 1
  const plotHeight = height - pad * 2
  const step = (width - pad * 2) / (points.length - 1)

  const x = (i: number) => pad + i * step
  const y = (value: number) => pad + (1 - value / span) * plotHeight

  const path = points.map((value, i) => `${x(i)},${y(value)}`).join(' ')
  const lastX = x(points.length - 1)
  const lastY = y(points[points.length - 1])

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={cn('overflow-visible', className)}
    >
      {baseline != null && baseline > 0 && (
        <line
          x1={pad}
          x2={width - pad}
          y1={y(baseline)}
          y2={y(baseline)}
          stroke="currentColor"
          strokeWidth={1}
          className="opacity-30"
        />
      )}
      <polyline
        points={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* The ring goes on first so the fill sits on top of it. */}
      <circle cx={lastX} cy={lastY} r={2.5} strokeWidth={2} className={surfaceClassName} fill="none" />
      <circle cx={lastX} cy={lastY} r={2.5} className={cn('fill-current', dotClassName)} />
    </svg>
  )
}
