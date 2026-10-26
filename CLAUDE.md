# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`web/` is the **frontend** of the "Start or Bench" fantasy-football capstone. Sibling dirs
`springapi/` (Spring Boot backend — see `springapi/CLAUDE.md`) and `database_local/` sit alongside it.

## Commands

```bash
npm run dev       # Vite dev server on port 3000
npm run build     # vite build && tsc (type-check is part of the build)
npm test          # vitest run
npm run lint      # eslint
npm run format    # prettier
npm run check     # prettier --write . && eslint --fix  (autofix pass)
```

## Stack

- **React 19** SPA (not Next.js) built with **Vite 7**. **TypeScript**, strict mode.
- **TanStack Router** with **file-based routing** (`autoCodeSplitting`). The route tree is
  generated at `src/routeTree.gen.ts` — **do not hand-edit it**; it regenerates from `src/routes/`.
- **Tailwind CSS v4** (`src/styles.css`) + **shadcn/ui** ("new-york" style, `zinc` base,
  CSS variables — see `components.json`). Icons: **lucide-react**.
- Other notables: `@tanstack/react-table`, `react-grid-layout`, `@react-oauth/google`,
  `@faker-js/faker` (dummy data).
- Package manager: **npm**.

## Project layout

| Path | Purpose |
|---|---|
| `src/routes/` | Pages via `createFileRoute(...)`; `__root.tsx` is the layout. `demo`-prefixed files are starter boilerplate, safe to delete. |
| `src/components/` | Feature components. |
| `src/components/ui/` | shadcn primitives + small presentational components (`StatCard`, `PositionBadge`, `PlayerHeadshot`, …). |
| `src/lib/api.ts` | **All backend calls + response types.** Source of truth for the API surface — read this before adding a call. |
| `src/lib/auth.ts` | Session persistence helpers (localStorage). |
| `src/lib/utils.ts` | `cn()` — the `clsx` + `tailwind-merge` class helper; use it for conditional classes. |
| `src/context/AuthContext.tsx` | Auth state provider, consumed via the `useAuth()` hook. |
| `src/data/` | Dummy data (`dummy.ts`, demo-table data). |

Path alias: `@/*` → `src/*`. **Gotcha:** the `@/hooks` alias is configured (`components.json`,
`tsconfig.json`) but `src/hooks/` does not exist yet — create the dir before using that alias.

## Conventions

- Components are **default-exported functional `.tsx`** with a `Props` interface (or inline props).
- Style with Tailwind classes composed through `cn()` (`src/lib/utils.ts`); variant-heavy
  components use `class-variance-authority`.
- Icons from `lucide-react`. Match the existing lightweight `// ─── section ───` comment style;
  heavy JSDoc is used only in `lib/` and `context/`.

## Auth model

- Login flows: password (`/login`, `/register`) and **Google OAuth** (`/oauth/google`, via
  `@react-oauth/google`). All return an app **JWT + user profile** (`AuthResult` in `api.ts`).
- **Read the logged-in user via `useAuth()`** (`user`, `token`, `isAuthenticated`, `login`,
  `logout`) — **not** `localStorage` directly. Components previously read `localStorage`; that was
  refactored (commits `bbbb332` → `fd3070f`) so state flows through `AuthContext`, backed by the
  `auth.ts` helpers as the single persistence point (keys `sob.token` / `sob.user`).
- Authenticated requests: use `apiFetch()` in `api.ts` — it attaches the bearer token and clears
  the session on a `401`. Plain `fetch` is used only for public/auth endpoints.
- Config is **env-driven**: `VITE_API_BASE_URL` (defaults to `http://localhost:8080`, in `api.ts`)
  and `VITE_GOOGLE_CLIENT_ID` (wired into `<GoogleOAuthProvider>` in `src/main.tsx`).

## Data state

The UI is mid-migration from **dummy data** (`src/data/`) to the **real Spring API** (`src/lib/api.ts`,
already wired with typed endpoints for players/teams/stats/fantasy leagues/teams/rosters). When
adding a feature, prefer the real endpoint if it exists; the backend contract is in `springapi/CLAUDE.md`.

## In-flight / not-yet-built (gotchas)

- **`LIVE_TICKER_DESIGN.md`** (repo root) is the design for the live score ticker — all three phases
  are implemented (the three Spring GET endpoints, `src/lib/useLiveGames.ts`,
  `src/lib/useLiveFantasyPoints.ts`, `src/components/LiveTickerBanner.tsx` mounted in `__root.tsx`):
  scores/clock, gated on login, plus a starred highlight + live "Your: X.X pts" sum for the
  currently-selected team's **starters** on `useCurrentTeam()`. The design uses plain polling, not
  SSE/WebSocket — see the doc's "Why polling" section for why. **Not yet verified in a real
  browser** — confirm visually before merging `feat/live-ticker`.
- **Tests:** Vitest + React Testing Library (`jsdom`) are installed but there are **zero test files**
  and no vitest config block in `vite.config.ts`. Add a `test` config + setup file before writing the
  first test.
- `README.md` is mostly the TanStack starter boilerplate; this file is the project-specific guidance.
