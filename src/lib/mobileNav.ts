// A tiny pub/sub so something outside Header (the tour engine) can ask the
// mobile nav drawer to open, without lifting its `isOpen` state out of the
// component that owns it. Follows the same listener-set shape as
// currentTeam.ts, minus the localStorage persistence — this is transient,
// in-memory UI state, not something that should survive a refresh.

type Listener = () => void

const listeners = new Set<Listener>()

/** Asks the mobile drawer to open — e.g. a tour step's target lives in it. */
export function requestMobileNavOpen(): void {
  for (const listener of listeners) listener()
}

export function subscribeToMobileNavOpenRequest(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
