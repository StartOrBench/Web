import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type PlayerStatus = 'active' | 'questionable' | 'out' | 'bye'

export const statusConfig: Record<PlayerStatus, { icon: LucideIcon; color: string; label: string }> = {
  active: { icon: CheckCircle2, color: 'text-green-400', label: 'Active' },
  questionable: { icon: AlertCircle, color: 'text-yellow-400', label: 'Questionable' },
  out: { icon: XCircle, color: 'text-red-400', label: 'Out' },
  bye: { icon: XCircle, color: 'text-gray-500', label: 'Bye Week' },
}

/**
 * Collapses the free-text `injuryStatus` off `nfl_player_injuries` (ESPN's wording, e.g.
 * "Questionable", "Doubtful", "Out", "Injured Reserve") onto the four buckets `statusConfig`
 * knows how to render. There's no bye-week signal here — that comes from the schedule, not
 * the injury report — so this never returns `'bye'`.
 */
export function mapInjuryStatus(injuryStatus: string | null | undefined): PlayerStatus {
  if (!injuryStatus) return 'active'
  const s = injuryStatus.toLowerCase()
  if (s.includes('quest')) return 'questionable'
  if (
    s.includes('doubt') ||
    s.includes('out') ||
    s.includes('ir') ||
    s.includes('reserve') ||
    s.includes('pup') ||
    s.includes('suspend')
  ) {
    return 'out'
  }
  // Anything else (e.g. "Active", "Probable") isn't a doubt/out-type designation,
  // so it shouldn't be flagged as questionable — that previously caught every
  // non-null status the three checks above didn't recognize.
  return 'active'
}
