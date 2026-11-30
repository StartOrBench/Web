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

// The real step list from TUTORIAL_DESIGN.md. Spans three routes — the tour
// engine navigates between them itself (see TourContext.goToStep).
export const TOUR_STEPS: Array<TourStep> = [
  {
    id: 'welcome',
    route: '/',
    target: 'dashboard-stats',
    title: 'Your season at a glance',
    body: 'Record, points for, projected lineup score, and league rank — all live.',
    placement: 'bottom',
  },
  {
    id: 'lineup',
    route: '/',
    target: 'dashboard-lineup-widget',
    title: "This week's starters",
    body: 'Your starting lineup and their projected points, right on the dashboard.',
    placement: 'right',
  },
  {
    id: 'rearrange',
    route: '/',
    target: 'dashboard-grid',
    title: 'Make it yours',
    body: 'Drag any card by its top handle to rearrange or resize the dashboard. Reset Layout undoes it.',
    placement: 'top',
  },
  {
    id: 'players-search',
    route: '/players',
    target: 'players-search',
    title: 'Find any player',
    body: 'Search every NFL player by name and see their season stats, even ones not on your roster.',
    placement: 'bottom',
  },
  {
    id: 'optimize',
    route: '/my-team',
    target: 'my-team-optimize-btn',
    title: 'One click, best lineup',
    body: 'Optimize Lineup fills your starting slots with your highest-projected players.',
    placement: 'bottom',
  },
  {
    id: 'save',
    route: '/my-team',
    target: 'my-team-save-btn',
    title: "Don't forget to save",
    body: 'Lineup changes stay local until you hit Save, so you can experiment freely first.',
    placement: 'bottom',
  },
  {
    id: 'team-switcher',
    route: '/my-team',
    target: 'team-switcher',
    title: 'Managing more than one team?',
    body: 'Switch which fantasy team the whole app is scoped to, right from the header.',
    placement: 'bottom',
  },
  {
    id: 'nav',
    route: '/my-team',
    target: 'nav-trades',
    title: "That's the tour",
    body: 'Explore Trades, Players, and your Dashboard whenever you like.',
    placement: 'bottom',
  },
]
