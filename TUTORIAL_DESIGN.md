# Interactive Guided Tour — Feature Design

> **Scope note:** this is a product tour (teaching a new user how the app works), distinct from the
> existing `/welcome` flow, which is account *setup* (choosing a username, joining a league). The
> two are related — the tour's natural entry point is right after setup finishes — but `/welcome`
> itself is out of scope here and untouched.

## Overview

A step-by-step walkthrough that highlights real UI elements on the real pages a user will actually
use — not a slideshow of screenshots. Each step dims the rest of the screen, cuts a spotlight around
one live element, and shows a small card next to it with a short explanation and Next/Back/Skip
controls. Steps can span multiple routes: the tour drives navigation itself when a step's target
lives on a different page than the current one.

Two entry points:
1. **Auto-start** once, right after a first-time user finishes `/welcome` setup.
2. **Replay Tutorial** — a persistent control (Header overflow + Profile page) that restarts it
   on demand, for a user who skipped it or just wants a refresher.

---

## What It Looks Like

```
┌─────────────────────────────────────────────────────────────────────┐
│  Header / Nav                                    ░░░░░░░░░░░░░░░░░  │
├─────────────────────────────────────────────────────────────────────┤
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│  ░░░░┌──────────────────┐░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│  ░░░░│  My Lineup       │░░░░░░░ ┌─────────────────────────┐░░░░░░░ │
│  ░░░░│  (spotlit, full  │░░░░░░░ │ This is your lineup.     │░░░░░░░ │
│  ░░░░│   opacity, real  │◄───────┤ Drag players between     │░░░░░░░ │
│  ░░░░│   widget)        │░░░░░░░ │ starters and bench.      │░░░░░░░ │
│  ░░░░└──────────────────┘░░░░░░░ │           ‹ Back  Next › │░░░░░░░ │
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  Step 3 of 8    Skip tour │░░░░░░░ │
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ └─────────────────────────┘░░░░░░░ │
└─────────────────────────────────────────────────────────────────────┘
```

Rest of the page is a dimmed, non-interactive scrim; the spotlit element sits above it at full
brightness and remains the real, live, interactive component underneath (not a screenshot).

---

## Why a hand-built step engine instead of a library (e.g. `react-joyride`)

`react-joyride` or similar would get a working tour up faster. Building the targeting/positioning
engine ourselves instead, for the same reason the live ticker was built on plain polling rather than
adopting the first off-the-shelf real-time option: **the engineering is the point.** A dropped-in
library wires a prop list; a hand-built one requires actually solving element targeting, scroll/
viewport math, cross-route sequencing, and persistence — which is what this feature is meant to
demonstrate. It's also a small surface area (one overlay, one context, one step registry), so the
"just use a library" case is weaker here than it would be for something like drag-and-drop.

The one thing taken from the ecosystem's conventions rather than reinvented: targeting steps by a
`data-tour="<id>"` attribute on the target element, not by CSS selector or ref-passing. Attributes
survive re-renders and don't require plumbing a ref through every widget that wants to be a stop.

---

## Architecture

```
┌──────────────────────┐     ┌───────────────────────────┐
│ src/lib/tourSteps.ts  │     │ src/context/TourContext.tsx│
│  step registry:       │────▶│  - current step index      │
│  { id, route, target, │     │  - start()/next()/back()/  │
│    title, body }[]     │     │    skip()/finish()         │
└──────────────────────┘     │  - persists progress        │
                               └─────────────┬───────────────┘
                                             │ exposes useTour()
                               ┌─────────────▼───────────────┐
                               │ src/components/TourOverlay.tsx│
                               │  - portal to <body>           │
                               │  - finds document.querySelector│
                               │    (`[data-tour="<target>"]`) │
                               │  - measures via               │
                               │    getBoundingClientRect()    │
                               │  - draws scrim + spotlight    │
                               │    cutout (CSS clip-path or   │
                               │    4-box technique)           │
                               │  - positions the step card    │
                               │    on whichever side has room │
                               └────────────────────────────────┘
                 mounted once in __root.tsx, next to <LiveTickerBanner />

Pages opt in by adding data-tour="<id>" to the element each step targets:
  src/routes/index.tsx        → "dashboard-lineup-widget", "dashboard-matchup-widget", ...
  src/routes/my-team.tsx      → "my-team-optimize-btn", "my-team-save-btn"
  src/routes/players.tsx      → "players-search"
  src/components/Header.tsx   → "nav-my-team", "nav-players", "team-switcher"
```

### Step registry shape

```ts
interface TourStep {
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

export const TOUR_STEPS: Array<TourStep> = [
  { id: 'welcome', route: '/', target: 'dashboard-stats', title: 'Your season at a glance', body: '…' },
  { id: 'lineup', route: '/', target: 'dashboard-lineup-widget', title: 'This week\'s starters', body: '…' },
  { id: 'rearrange', route: '/', target: 'dashboard-grid', title: 'Make it yours', body: 'Drag any card to rearrange your dashboard.' },
  { id: 'players-search', route: '/players', target: 'players-search', title: 'Find any player', body: '…' },
  { id: 'optimize', route: '/my-team', target: 'my-team-optimize-btn', title: 'One click, best lineup', body: '…' },
  { id: 'save', route: '/my-team', target: 'my-team-save-btn', title: "Don't forget to save", body: '…' },
  { id: 'team-switcher', route: '/my-team', target: 'team-switcher', title: 'Managing more than one team?', body: '…' },
  { id: 'nav', route: '/my-team', target: 'nav-trades', title: "That's the tour", body: 'Explore Trades, Players, and your Dashboard whenever you like.' },
]
```

Cross-route sequencing: `TourContext.next()` checks the next step's `route` against the router's
current pathname; if they differ, it calls TanStack Router's `navigate()` first and waits for the
route change before measuring the new target (a `useEffect` keyed on pathname + step index, not a
fixed timeout — the measurement retries on an interval until the element with the matching
`data-tour` attribute exists in the DOM, capped at a few seconds in case a step's target was
removed/renamed and should fail soft rather than hang the tour).

### Persistence

Follows the existing pattern in `src/lib/auth.ts` (`SETUP_DISMISSED_KEY` et al.) rather than
inventing a new one:

```ts
const TOUR_COMPLETED_KEY = 'sob.tourCompleted'   // localStorage — "has this browser seen it"
```

Keyed on the browser (`localStorage`), not the account — there's no backend column for this and
adding one is out of scope for a UI-only feature. A user who clears storage or switches browsers
just sees it again once, which is an acceptable edge rather than a bug.

- `start()` is called automatically once, from `__root.tsx`, when: `isAuthenticated`, the user has
  already cleared `needsProfileSetup` (tour never competes with the `/welcome` redirect — see
  `RootLayout`'s existing effect), and `TOUR_COMPLETED_KEY` is unset.
- `finish()` and `skip()` both set `TOUR_COMPLETED_KEY` — skipping shouldn't re-prompt every
  session, same reasoning `/welcome`'s dismiss uses, except this one is permanent (`localStorage`,
  not `sessionStorage`) since skipping a *product tour* is a real "no thanks," not "not right now."
- "Replay Tutorial" (Header menu + Profile page) calls `start()` directly regardless of the flag —
  it doesn't need to touch `TOUR_COMPLETED_KEY` at all, since finishing a replay naturally leaves it
  set the same way it already was.

---

## Edge Cases

| Scenario | Behavior |
|---|---|
| Target element not mounted yet (async data still loading) | `TourOverlay` polls for the `data-tour` selector on a short interval (not a fixed delay) before rendering the spotlight; shows nothing (not a broken spotlight at 0×0) until found or a timeout is hit |
| Step's target never appears (removed/renamed, or conditionally absent — e.g. no team selected) | After the timeout, auto-advance to the next step rather than stalling the tour |
| Window resized / breakpoint change mid-step | `ResizeObserver` on the target re-measures and repositions the spotlight + card live |
| Target is inside a scrollable container (e.g. a dashboard widget's internal list) | `scrollIntoView({ block: 'nearest' })` before measuring |
| Card has no room on the preferred side | Try the other three sides in order; if none fit (narrow mobile viewport), fall back to a centered modal-style card instead of a pointer-anchored one |
| Mobile vs. desktop nav (`Header` renders two different DOMs — inline nav vs. drawer) | Steps that target nav items specify a target id present in **both** DOMs (the drawer's items reuse `data-tour` the same as the inline ones) so the same step works at any width; a step can't assume the drawer is open — if its target lives in the closed drawer, the step opens it first (same `isOpen` state `Header` already owns, lifted or triggered via the tour context) |
| User navigates away manually mid-tour (clicks something unrelated) | Tour does not fight the user or force-navigate back; it just continues from wherever they land if the *next* step's route matches, otherwise it pauses until they return or hits Skip |
| Dashboard widgets reordered by drag before/during the tour | Unaffected — steps target widgets by their `data-tour` id, not grid position, so `react-grid-layout` drag state is irrelevant to targeting |
| User already mid-tour in one tab, opens the app in a second tab | Each tab runs its own in-memory step index (not synced); only the final completed flag is shared via `localStorage`, same as the session-notification pattern in `auth.ts` |

---

## Files

### New
| File | Purpose |
|---|---|
| `src/lib/tourSteps.ts` | The step registry (data only — no JSX) |
| `src/context/TourContext.tsx` | `TourProvider` + `useTour()`: step index, start/next/back/skip/finish, cross-route navigation, persistence |
| `src/components/TourOverlay.tsx` | Portal-rendered scrim + spotlight + step card; measurement, repositioning, scroll-into-view |

### Modified
| File | Change |
|---|---|
| `src/routes/__root.tsx` | Wrap in `<TourProvider>`; mount `<TourOverlay />` alongside `<LiveTickerBanner />`; add the auto-start effect |
| `src/routes/index.tsx` | `data-tour="dashboard-stats"`, `"dashboard-lineup-widget"`, `"dashboard-grid"` on the relevant elements |
| `src/routes/my-team.tsx` | `data-tour` on the Optimize Lineup (`my-team.tsx:563`) and Save Lineup (`my-team.tsx:579`) buttons |
| `src/routes/players.tsx` | `data-tour="players-search"` on the search input (`players.tsx:362`) |
| `src/components/Header.tsx` | `data-tour` on relevant nav links (both inline and drawer copies) and `TeamSwitcher`; a "Replay Tutorial" item |
| `src/routes/profile.tsx` | A "Replay Tutorial" button/section |

No backend changes — this is entirely a frontend feature over data already in the client (routes,
DOM, `localStorage`).

---

## Implementation Phases

Budgeted against a ~20-30 hour allocation.

### Phase 1 — Core step engine (≈ 8-10h)
- `TourContext` (state machine: index, start/next/back/skip/finish)
- `TourOverlay`: portal, scrim, spotlight cutout, card positioning with the 4-side fallback, polling
  measurement, `ResizeObserver`
- A throwaway 2-3 step test fixture to validate the engine in isolation before writing real content
- **Checkpoint:** engine correctly spotlights and repositions an element across a resize, with no
  real tour content yet

### Phase 2 — Real content across the app (≈ 6-8h)
- `data-tour` attributes + copy for the actual step list above (dashboard, players, my-team, header)
- Cross-route navigation between steps, including the "open the mobile drawer first" case
- **Checkpoint:** walk the full tour start-to-finish on both desktop and a narrow viewport

### Phase 3 — Persistence & entry points (≈ 4-6h)
- `TOUR_COMPLETED_KEY`, auto-start effect in `__root.tsx` gated correctly against `/welcome`
- "Replay Tutorial" in Header + Profile
- **Checkpoint:** fresh account → auto-starts once after setup; completing or skipping means it
  never auto-starts again; Replay always works

### Phase 4 — Polish / stretch (≈ 2-4h, cut first if time runs short)
- Smoother enter/exit transitions between steps
- Keyboard support (Esc to skip, arrow keys to step)
- Edge-case pass against the table above on a real narrow device, not just devtools emulation
