import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ShieldHalf } from 'lucide-react'
import { useCurrentTeam } from '@/context/TeamContext'
import { cn } from '@/lib/utils'

interface TeamSwitcherProps {
  className?: string
}

/**
 * Lets a user with more than one fantasy team pick which one the app is
 * currently scoped to — rendered in the global header and again near the
 * top of My Team, both reading/writing the same `TeamContext` selection.
 * Deliberately renders nothing with 0 or 1 team: there's nothing to switch.
 */
export default function TeamSwitcher({ className }: TeamSwitcherProps) {
  const { teams, loading, currentTeam, setCurrentTeamId } = useCurrentTeam()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function onPointerDown(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (loading || teams.length <= 1) return null

  return (
    <div className={cn('relative', className)} ref={containerRef} data-tour="team-switcher">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
      >
        <ShieldHalf size={15} className="text-green-400 flex-shrink-0" />
        <span className="max-w-[10rem] truncate">{currentTeam?.teamName ?? 'Select team'}</span>
        <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-gray-800 border border-gray-700 rounded-lg shadow-xl py-1 z-50">
          {teams.map((team) => {
            const isActive = team.teamId === currentTeam?.teamId
            return (
              <button
                key={team.teamId}
                onClick={() => {
                  setCurrentTeamId(team.teamId)
                  setOpen(false)
                }}
                className={cn(
                  'flex items-center gap-2 w-full px-3 py-2 text-left text-sm transition-colors',
                  isActive ? 'bg-green-600/10 text-green-400' : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                )}
              >
                <div className="flex-1 min-w-0">
                  <p className="truncate font-medium">{team.teamName}</p>
                  <p className="truncate text-xs text-gray-500">{team.leagueName}</p>
                </div>
                {isActive && <Check size={14} className="flex-shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
