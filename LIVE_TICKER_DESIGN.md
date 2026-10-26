# Live Ticker Banner — Feature Design

> **Revision note:** this replaces an earlier draft of this doc. That draft assumed Spring Boot would
> fetch directly from ESPN/Sleeper. It turns out the `etl_pipeline` repo already does exactly that
> (see "What already exists" below) — so the real work here is reading data that's already landing
> in Postgres, not fetching it again. Architecture, endpoints, and phases below are corrected
> accordingly. Scope is **ticker only** — the related game-time lineup/trade lock TODOs
> (`FantasyLineupService`, `TradeService.requireRostersUnlocked` in `springapi/CLAUDE.md`) are a
> separate follow-up that happens to depend on the same `nfl_scoreboard` table.

## Overview

A horizontal strip pinned below the sticky navigation header, visible on every page. It shows all NFL games in progress (or scheduled today), highlights games where the logged-in user's **currently selected fantasy team** has roster players, and displays a live running fantasy point total for those players.

---

## What It Looks Like

```
┌─────────────────────────────────────────────────────────────────────┐
│  Header / Nav                                                       │
├─────────────────────────────────────────────────────────────────────┤
│  BUF 14  vs  KC 21  Q3 8:42  │ ★ MIA 7  vs  NE 10  Q2  Your: 9.4  │  ← ticker
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│                     Page Content                                    │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

- Games auto-scroll horizontally when there are more than fit on screen
- Games with a roster player are marked with ★ and a gold border
- Highlighted games show "Your: X.X pts" — the live sum of fantasy points for the selected team's players (and defense, see caveat below) in that game
- Banner is hidden entirely when there are no games today (off-season, bye week, etc.) **or when the user isn't logged in** (see Auth below)

---

## What already exists (read this before writing a fetcher)

The `etl_pipeline` repo (a separate Python project, scheduled via cron — see its README) already
polls both external APIs on game days and writes the results into our own Postgres through
existing, `SERVICE`-role-only Spring endpoints:

| Pipeline job | Polls | Writes via | Lands in |
|---|---|---|---|
| `pipeline/nfl_scoreboard.py` | ESPN scoreboard, every 30s | `POST /nfl/scoreboard/batch` | `nfl_scoreboard` (V16) |
| `pipeline/nfl_boxscores.py` | Sleeper weekly stats, every 30s | `POST /stats/weekly/live/batch` | `nfl_player_weekly_stats.fantasy_points_ppr`, keyed by our own `player_id` UUID |
| same job | same poll | `POST /stats/weekly/defense/live/batch` | `nfl_defense_weekly_stats.fantasy_points_ppr` — **only written when a game ends**, not every 30s |

Both pollers exit once nothing is live or kicking off within 15 minutes, and a second run started
while one is already going exits immediately — so there's never double-polling of the external
APIs.

Player → Sleeper-ID mapping is already solved by `nfl_player_id_link` (V1, `sleeper_id`/`espn_id`)
and used by the pipeline itself. **Nothing on the Spring or React side needs to resolve Sleeper IDs
at all** — by the time our DB has the data, it's already keyed by our own UUIDs.

**Consequence:** there is no `LiveGameFetcher`, no `@Scheduled` polling loop, and no direct ESPN/
Sleeper calls anywhere in this feature. All backend work below is new **read-only GET endpoints**
over tables the pipeline already keeps fresh.

---

## Data Sources (for the frontend)

| Source | Used for |
|---|---|
| `GET /nfl/scoreboard/today` *(new)* | Today's games: scores, quarter, clock, team abbrs, status |
| `GET /stats/weekly/{season}/{week}/live-points` *(new)* | `{playerId, fantasyPointsPpr}` for every player that week |
| `GET /defenses/fantasy/{season}/{week}` *(new, bulk variant of the existing per-team route)* | `{teamAbbr, fantasyPointsPpr}` for every defense that week |

`season`/`week` for the second and third calls come **from the scoreboard response itself** — every
row in `nfl_scoreboard` already carries its own `season`/`week`, so the frontend never needs to ask
"what week is it" separately (no Sleeper-state call needed).

No external API is called by the frontend or by Spring. Everything above is a plain Postgres read.

---

## Architecture

```
                 (already running, unchanged — see etl_pipeline README)
ESPN Scoreboard API ──► nfl_scoreboard.py ──► POST /nfl/scoreboard/batch ─────┐
Sleeper Stats API   ──► nfl_boxscores.py  ──► POST /stats/weekly/live/batch   ├──► Postgres
                                           └─► POST /stats/weekly/defense/.../batch

                              (new, this feature)
                        ┌───────────────────────────┐
                        │ GET /nfl/scoreboard/today  │
                        │ GET /stats/.../live-points │ ── plain GET, bearer JWT like
                        │ GET /defenses/fantasy/...  │    every other authenticated route
                        └─────────────┬─────────────┘
                                      │ polled every ~20-30s
                            ┌─────────▼──────────┐
                            │  useLiveGames hook  │  (React, setInterval + fetch, no SSE)
                            └─────────┬──────────┘
                                      │
                            ┌─────────▼──────────┐
                            │ LiveTickerBanner    │  intersects with useCurrentTeam()'s roster
                            │  component          │  sums live fantasy pts
                            └────────────────────┘
```

### Why polling instead of SSE

The original draft chose SSE on the theory that Spring would be the one hitting external APIs and
wanted to avoid redundant calls. That reasoning doesn't apply once the data is already sitting in
Postgres, refreshed on a fixed 30s cadence by a process outside our control — polling a cheap DB
read every 20-30s costs nothing extra upstream. SSE would also have fought the existing auth model:
every authenticated route in this app uses a bearer JWT (`SecurityConfig`, `anyRequest()
.authenticated()`), and the browser's `EventSource` API **can't send custom headers**, so SSE would
have needed a separate auth path (token-in-querystring or cookies) that doesn't exist anywhere else
in the codebase. Plain `apiFetch()` polling needs none of that.

---

## Backend Changes (Spring Boot)

No new package, no `@EnableScheduling`, no CORS changes for SSE. Three new GET routes on **existing**
controllers/repositories, plus their DTOs:

| File | Change |
|---|---|
| `nflscores/NflScoresController.java` | Add `GET /nfl/scoreboard/today` |
| `nflscores/NflScoresRepository.java` | Add `findToday()` — `where game_datetime::date = current_date or game_state = 'in'`, ordered by `game_datetime` |
| `stats/weekly/NflPlayerWeeklyStatsController.java` | Add `GET /stats/weekly/{season}/{week}/live-points` |
| `stats/weekly/NflPlayerWeeklyStatsRepository.java` | Add `getLivePoints(season, week)` — `select player_id, fantasy_points_ppr from nfl_player_weekly_stats where season = ? and week = ?` |
| `stats/weekly/dto/NflPlayerLivePointsDto.java` *(new)* | `record NflPlayerLivePointsDto(UUID playerId, BigDecimal fantasyPointsPpr)` |
| `nfldefenses/NflDefenseController.java` | Add `GET /defenses/fantasy/{season}/{week}` (bulk, no `teamAbbr` path segment) |
| `nfldefenses/NflDefenseRepository.java` | Add `findAllFantasyStats(season, week)` — same query as `findFantasyStats` minus the `team_abbr =` filter |

All three are plain authenticated GETs, same `hasRole` story as every other read route, no
`SecurityConfig` changes.

### Auth decision (deviates from the original draft)

The original draft's edge case said a logged-out user still sees all games, just without
highlights. That requires a **public** scoreboard route, which would be the first `permitAll()` GET
in the app (`CLAUDE.md`: "everything else — including all GET NFL/stats/defense data — needs a
valid bearer token"). To stay consistent with that existing convention rather than carving out an
exception, **the banner is hidden entirely for logged-out users** instead. Revisit if product wants
the banner public later — it would just mean adding these three routes to `permitAll()`.

### `playerLivePoints` has no defense equivalent in one map

The old `LiveGameDto.playerLivePoints: Map<playerId, pts>` conflated players and defenses. Since
defenses are keyed by `team_abbr`, not `player_id`, keep them as two separate lookups on the
frontend (`Map<playerId, pts>` from `live-points`, `Map<teamAbbr, pts>` from `defenses/fantasy/...`)
rather than forcing them into one map.

---

## Frontend Changes (React)

### New Files

| File | Purpose |
|---|---|
| `src/lib/useLiveGames.ts` | Polls `GET /nfl/scoreboard/today` on an interval (~20-30s); returns `LiveGame[]` |
| `src/lib/useLiveFantasyPoints.ts` | Given the current season/week (from the games response), polls the live-points and defense-fantasy endpoints on the same interval; returns `Map<playerId, pts>` + `Map<teamAbbr, pts>` |
| `src/components/LiveTickerBanner.tsx` | The banner UI — game cards, scrolling, highlights, fantasy point sum |

### Files Modified

| File | Change |
|---|---|
| `src/lib/api.ts` | Add `LiveGame`, `NflPlayerLivePoints`, `NflDefenseFantasyStats` interfaces + three fetch functions for the new GET routes |
| `src/routes/__root.tsx` | Mount `<LiveTickerBanner />` between `<Header />` and `<Outlet />` |
| `src/styles.css` | Add `@keyframes ticker-scroll` CSS animation |

**No `useRosterTeams.ts`.** The original draft's version of this hook read the user straight out of
`localStorage`, which is exactly the pattern `CLAUDE.md` says was refactored away in favor of
`AuthContext`/`useAuth()`. More importantly, it also doesn't need to exist as new code: the app
already has `useCurrentTeam()` (`src/context/TeamContext.tsx`) for "which of the user's fantasy
teams is selected," backed by `useMyTeams()`. The banner should:

1. Read `currentTeamId` from `useCurrentTeam()`.
2. Fetch that team's roster with the existing `getFantasyRosterByTeam(rosterId)` (`api.ts:759`),
   which already returns `teamAbbr` per entry (`FantasyRosterEntry.teamAbbr`) — no separate
   "which NFL teams does my roster touch" derivation needed.
3. Build `Set<playerId>`, `Set<defId → teamAbbr>`, and `Set<teamAbbr>` straight from that roster
   response.

A user with no selected team (not logged in, or no fantasy team yet) just gets empty sets — the
banner falls back to "all games, no highlights" the same way the original draft described, except
now gated on `useAuth().isAuthenticated` per the Auth decision above, not `useRosterTeams`.

### How the Seamless Scroll Works

Unchanged from the original draft. The card list is rendered **twice** side-by-side inside a
`width: max-content` flex container. The CSS animation translates by exactly `-50%` and loops —
because the first and second copies are identical, the eye sees a seamless infinite scroll.

```css
@keyframes ticker-scroll {
  0%   { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
.animate-ticker { animation: ticker-scroll 30s linear infinite; }
```

### Fantasy point sum per highlighted game

```
sum of playerLivePoints.get(id) for each id in rosterPlayerIds
    that appears in that game's two teams
  + defenseLivePoints.get(teamAbbr) if the roster's DEF is one of the two teams
```

---

## Edge Cases

| Scenario | Behavior |
|---|---|
| Off-season | `nfl_scoreboard` has no rows for today; banner hidden |
| No games today | Same — empty result from `/nfl/scoreboard/today`; banner hidden |
| Player on bye | Their team not in any active game → no highlight, no pts |
| Poll request fails | Keep showing the last successful data; retry on the next interval tick (no auto-reconnect machinery needed — it's just the next `fetch`) |
| User not logged in | Banner hidden entirely (see Auth decision above — **changed** from the original draft's "show all games, no highlights") |
| No team selected yet (logged in, no fantasy team) | Banner shows all games, no highlights — `useCurrentTeam()` returns null/empty sets |
| ESPN API down | Unchanged pipeline behavior: the poller logs and skips; `nfl_scoreboard` just doesn't get fresher — frontend keeps showing the last value Spring returns |
| Sleeper API down | Same — `nfl_player_weekly_stats.fantasy_points_ppr` stays at its last written value |
| User's DEF is playing | Their contribution to "Your: X.X pts" stays frozen at the pre-game value until the game ends — `nfl_defense_weekly_stats` is only written at game-end by the pipeline, not every 30s like player stats. Worth a small UI affordance later (e.g. a "final" vs "live" indicator per component) but out of scope for v1 |

---

## Implementation Phases

### Phase 1 — Backend read endpoints ✅ done
- `GET /nfl/scoreboard/today` (`NflScoresController` + `NflScoresRepository.findToday()`)
- `GET /stats/weekly/{season}/{week}/live-points` (+ `NflPlayerLivePointsDto`)
- `GET /defenses/fantasy/{season}/{week}` (bulk)
- **Checkpoint:** `curl` each with a valid bearer token on a game day; confirm shapes match the DTOs above

### Phase 2 — Frontend banner (no highlights yet) ✅ done
- `LiveGame`, `NflPlayerLivePoints`, `NflDefenseFantasyStats` interfaces + fetch functions in `api.ts`
- `useLiveGames` hook (polling)
- CSS animation in `styles.css`
- `LiveTickerBanner` component (games display + scrolling, gated on `useAuth().isAuthenticated`)
- Mount in `__root.tsx`
- **Checkpoint:** banner scrolls with live data on a game day; updates roughly every 20-30s

### Phase 3 — Roster highlights + live points ✅ done
- `useLiveFantasyPoints` hook
- Wire `useCurrentTeam()` + `getFantasyRosterByTeam()` into the banner
- Highlight logic + "Your pts" sum (players + defense, per the two-map approach above) — **starters only**,
  since a benched player isn't scoring for the team right now
- **Checkpoint:** logged-in user with a selected team sees a gold border on games with their players/defense, and a live point total that updates on the poll interval
- **Not yet verified in a real browser** — code compiles and type-checks but hasn't been visually confirmed; do that before merging
