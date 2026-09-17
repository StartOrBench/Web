import { useEffect, useState } from 'react'

import { computeNflWeek, fetchNflWeek } from '@/lib/nflWeek'

/**
 * The current NFL week, for anything rendering a "Week N" label.
 *
 * Seeded synchronously from the calendar so the first paint already shows a
 * plausible week rather than a placeholder, then corrected once Sleeper's state
 * endpoint answers. `fetchNflWeek` caches its request, so every caller on the
 * page shares one round trip.
 */
export function useNflWeek(): number {
  const [week, setWeek] = useState(() => computeNflWeek(new Date()))

  useEffect(() => {
    let cancelled = false
    fetchNflWeek().then((live) => {
      if (!cancelled) setWeek(live)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return week
}
