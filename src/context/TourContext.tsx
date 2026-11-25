import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { TourStep } from '@/lib/tourSteps'
import { TOUR_STEPS } from '@/lib/tourSteps'

// Same persistence pattern as lib/auth.ts's SETUP_DISMISSED_KEY — a plain
// localStorage flag, not a backend column. No account-level record means a
// cleared browser or a different device just sees the tour again once, which
// is an acceptable edge rather than a bug.
const TOUR_COMPLETED_KEY = 'sob.tourCompleted'

function readCompleted(): boolean {
  try {
    return localStorage.getItem(TOUR_COMPLETED_KEY) === '1'
  } catch {
    return false
  }
}

function markCompleted(): void {
  try {
    localStorage.setItem(TOUR_COMPLETED_KEY, '1')
  } catch {
    // Storage may be unavailable (private mode / quota) — worst case the
    // tour offers to run again next session.
  }
}

interface TourContextValue {
  active: boolean
  currentStep: TourStep | null
  stepIndex: number
  totalSteps: number
  /** Whether this browser has ever finished or skipped the tour. */
  hasCompleted: boolean
  start: () => void
  next: () => void
  back: () => void
  skip: () => void
}

const TourContext = createContext<TourContextValue | null>(null)

export function TourProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [active, setActive] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [hasCompleted, setHasCompleted] = useState(readCompleted)

  // Centralizes "jump to step N": sets the index and, if that step's target
  // lives on a different route than the one we're on, navigates there. The
  // actual wait for the target to mount happens in TourOverlay, which polls
  // the DOM rather than this hook guessing at a timeout.
  const goToStep = useCallback(
    (index: number) => {
      const step = TOUR_STEPS[index]
      setStepIndex(index)
      if (step.route !== pathname) {
        navigate({ to: step.route })
      }
    },
    [navigate, pathname],
  )

  const finish = useCallback(() => {
    setActive(false)
    markCompleted()
    setHasCompleted(true)
  }, [])

  const start = useCallback(() => {
    setActive(true)
    goToStep(0)
  }, [goToStep])

  const next = useCallback(() => {
    const nextIndex = stepIndex + 1
    if (nextIndex >= TOUR_STEPS.length) {
      finish()
      return
    }
    goToStep(nextIndex)
  }, [stepIndex, goToStep, finish])

  const back = useCallback(() => {
    goToStep(Math.max(0, stepIndex - 1))
  }, [stepIndex, goToStep])

  // Skipping is a real "no thanks," not "not right now" — it marks the tour
  // completed the same as finishing it, so it doesn't re-prompt every session.
  const skip = useCallback(() => {
    finish()
  }, [finish])

  const value = useMemo<TourContextValue>(
    () => ({
      active,
      currentStep: active ? TOUR_STEPS[stepIndex] ?? null : null,
      stepIndex,
      totalSteps: TOUR_STEPS.length,
      hasCompleted,
      start,
      next,
      back,
      skip,
    }),
    [active, stepIndex, hasCompleted, start, next, back, skip],
  )

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext)
  if (!ctx) {
    throw new Error('useTour must be used within a TourProvider')
  }
  return ctx
}
