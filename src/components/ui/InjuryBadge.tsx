import { mapInjuryStatus } from '@/lib/playerStatus'

const badgeColors: Record<'questionable' | 'out', string> = {
  questionable: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  out: 'bg-red-500/20 text-red-400 border-red-500/30',
}

/** Renders nothing when the player isn't on the injury report. */
export default function InjuryBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null
  const bucket = mapInjuryStatus(status)
  if (bucket === 'active' || bucket === 'bye') return null

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${badgeColors[bucket]}`}>
      {status}
    </span>
  )
}
