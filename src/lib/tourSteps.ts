export interface TourStep {
  id: string
  /** Route this step's target lives on; TourOverlay navigates here if we're elsewhere. */
  route: string
  /** Matches a data-tour="<target>" attribute somewhere on `route`. */
  target: string
  title: string
  body: string
  /** Side to prefer for the card, when there's room. Falls back automatically if not. */
  placement?: 'top' | 'bottom' | 'left' | 'right'
}

// Phase 1 fixture — exercises the engine end to end (same-route spotlight,
// cross-route navigation, polling for a target that mounts after a route
// change) before Phase 2 replaces this with the full step list from
// TUTORIAL_DESIGN.md.
export const TOUR_STEPS: Array<TourStep> = [
  {
    id: 'logo',
    route: '/',
    target: 'app-logo',
    title: 'Welcome to StartOrBench',
    body: 'Quick tour — Back and Skip work anytime.',
    placement: 'bottom',
  },
  {
    id: 'nav-players',
    route: '/',
    target: 'nav-players',
    title: 'Browse players',
    body: 'Search every NFL player and see their season stats.',
    placement: 'bottom',
  },
  {
    id: 'players-search',
    route: '/players',
    target: 'players-search',
    title: 'Try the search',
    body: 'Type a name to filter the player list instantly.',
    placement: 'bottom',
  },
]
