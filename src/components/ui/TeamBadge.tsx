import { useState } from 'react'
import { getTeamBadgeStyle, getTeamLogoUrl } from '@/data/dummy'

interface TeamBadgeProps {
  teamKey: string
  size?: number
  className?: string
}

export default function TeamBadge({ teamKey, size = 16, className = '' }: TeamBadgeProps) {
  const [errored, setErrored] = useState(false)

  if (!errored) {
    return (
      <img
        src={getTeamLogoUrl(teamKey)}
        alt={teamKey}
        title={teamKey}
        width={size}
        height={size}
        className={`inline-block flex-shrink-0 object-contain ${className}`}
        onError={() => setErrored(true)}
      />
    )
  }

  return (
    <span
      className={`text-xs font-semibold px-1.5 py-0.5 rounded ${className}`}
      style={getTeamBadgeStyle(teamKey)}
    >
      {teamKey}
    </span>
  )
}
