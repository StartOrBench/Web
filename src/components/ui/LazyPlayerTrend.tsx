import { useEffect, useRef, useState } from 'react'

import PlayerTrendMini from '@/components/ui/PlayerTrendMini'
import { usePlayerTrend } from '@/hooks/usePlayerTrend'

interface Props {
  playerId: string
  /** How many of the most recent weeks the line covers. */
  weeks?: number
  /** Stroke class matching the surface behind it, for the end dot's ring. */
  surfaceClassName?: string
  className?: string
}

/**
 * A player's trend, fetched only once the row is on (or near) screen.
 *
 * A search can return 50 rows and a position browse hundreds, and each one costs
 * its own request — so firing them all on render would spend most of them on rows
 * the user scrolls straight past. The series is cached per player in `api.ts`, so
 * scrolling back up costs nothing.
 */
export default function LazyPlayerTrend({
  playerId,
  weeks,
  surfaceClassName,
  className,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (visible) return
    const el = ref.current
    if (!el) return

    // jsdom (and anything without the observer) can't report visibility, so it
    // falls back to fetching rather than showing a placeholder forever.
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }

    // A margin ahead of the viewport, so the line is usually already there by
    // the time the row is scrolled to.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  const { trend, loading } = usePlayerTrend(visible ? playerId : null)

  return (
    <div ref={ref} className={className}>
      <PlayerTrendMini
        trend={trend}
        loading={!visible || loading}
        weeks={weeks}
        surfaceClassName={surfaceClassName}
      />
    </div>
  )
}
