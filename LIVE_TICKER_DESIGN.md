# Live Ticker Banner — Feature Design

## Overview

A horizontal strip pinned below the sticky navigation header, visible on every page. It shows all NFL games in progress (or scheduled today), highlights games where the logged-in user has roster players, and displays a live running fantasy point total for those players.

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
- Highlighted games show "Your: X.X pts" — the live sum of fantasy points for the user's players in that game
- Banner is hidden entirely when there are no games today (off-season, bye week, etc.)

---

## Data Sources

| Source | Used For | Auth |
|--------|----------|------|
| [ESPN Scoreboard API](https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard) | Game scores, quarter, clock, team abbrs | None |
| [Sleeper Stats API](https://api.sleeper.app/v1/stats/nfl/regular/{season}/{week}) | Live player fantasy points (pts_ppr) | None |
| [Sleeper State API](https://api.sleeper.app/v1/state/nfl) | Current season and week number | None |

Both external APIs are free and require no API keys. The backend fetches both every 30 seconds and merges the results before broadcasting to all connected clients.

---

## Architecture

```
ESPN Scoreboard API  ──┐
                        ├──► LiveGameFetcher (Spring @Scheduled, 30s)
Sleeper Stats API   ──┘           │
                                  ▼
                          LiveGameCache (in-memory singleton)
                                  │
                                  ▼ broadcasts on each refresh
                      ┌───────────────────────┐
                      │  SSE Endpoint          │  GET /live/games/stream
                      │  (text/event-stream)   │
                      └───────────┬───────────┘
                                  │ pushes "games" event
                        ┌─────────▼──────────┐
                        │  useLiveGames hook  │  (React, EventSource)
                        └─────────┬──────────┘
                                  │
                        ┌─────────▼──────────┐
                        │ LiveTickerBanner    │  intersects with user roster
                        │  component          │  sums live fantasy pts
                        └────────────────────┘
```

### Why SSE over WebSocket or polling?

- All users see the **same game data** — the server only calls ESPN/Sleeper **once per 30 seconds** regardless of how many people are connected
- SSE (Server-Sent Events) is purpose-built for this: the server pushes the same update to all open connections simultaneously
- With 1,000 concurrent users: still only 1 external API call per 30s; Spring Boot holds 1,000 lightweight HTTP connections open and broadcasts in bulk
- Browser `EventSource` automatically reconnects if the connection drops — no custom retry logic needed
- WebSocket would be overkill (bidirectional; we only need server → client). Polling would waste requests and cause users to see updates at different times.

---

## Backend Changes (Spring Boot)

### New Package: `com.example.StartOrBenchAPI.live`

| File | Purpose |
|------|---------|
| `live/dto/LiveGameDto.java` | Data record sent over SSE to the browser |
| `live/dto/SleeperNflStateDto.java` | Parsed Sleeper state (season, week, type) |
| `live/LiveGameCache.java` | Thread-safe singleton; holds game list + SSE emitter registry |
| `live/LiveGameFetcher.java` | `@Scheduled` service; fetches ESPN + Sleeper; calls cache to broadcast |
| `live/LiveGameController.java` | `GET /live/games/stream` (SSE) + `GET /live/games` (HTTP snapshot) |

### `LiveGameDto` shape

```java
record LiveGameDto(
    String gameId,              // ESPN event ID
    String awayTeam,            // e.g. "BUF"
    String homeTeam,            // e.g. "KC"
    int awayScore,
    int homeScore,
    String status,              // "scheduled" | "in_progress" | "final"
    String clock,               // "8:42" or ""
    String quarter,             // "Q3", "OT", "FINAL", "7:30 PM ET"
    long lastUpdatedEpoch,
    Map<String, Double> playerLivePoints  // internal playerId (UUID) → pts_ppr
)
```

`playerLivePoints` lets the frontend sum fantasy points only for the specific players on the user's roster, without needing the backend to know which user is watching.

### Files Modified

| File | Change |
|------|--------|
| `StartOrBenchApiApplication.java` | Add `@EnableScheduling` |
| `application.yaml` | Add scheduler thread pool (`spring.task.scheduling.pool.size: 2`) |
| `config/WebConfig.java` | Add `exposedHeaders("Content-Type", "Cache-Control")` for SSE CORS |
| `nflPlayers/NflPlayerRepository.java` | Add `getSleeperIdsByTeam()` — returns active players with their Sleeper IDs grouped by team abbreviation |

### Thread Safety in `LiveGameCache`

- `CopyOnWriteArrayList<SseEmitter>` — safe for concurrent add/remove (on connect/disconnect) while the broadcast loop iterates
- `volatile List<LiveGameDto>` — guarantees the latest data is visible across threads without a lock
- `SseEmitter.send()` only called from the single scheduler thread — no concurrent-send risk

---

## Frontend Changes (React)

### New Files

| File | Purpose |
|------|---------|
| `src/lib/useLiveGames.ts` | Custom hook; manages `EventSource` connection; returns `LiveGame[]` |
| `src/lib/useRosterTeams.ts` | Reads user from localStorage; fetches roster; returns `Set<teamAbbr>` and `Set<playerUUID>` |
| `src/components/LiveTickerBanner.tsx` | The banner UI — game cards, scrolling, highlights, fantasy point sum |

### Files Modified

| File | Change |
|------|--------|
| `src/lib/api.ts` | Add `LiveGame` TypeScript interface + `getLiveGamesSnapshot()` HTTP fetch |
| `src/routes/__root.tsx` | Mount `<LiveTickerBanner />` between `<Header />` and `<Outlet />` |
| `src/styles.css` | Add `@keyframes ticker-scroll` CSS animation |

### How the Seamless Scroll Works

The card list is rendered **twice** side-by-side inside a `width: max-content` flex container. The CSS animation translates by exactly `-50%` and loops — because the first and second copies are identical, the eye sees a seamless infinite scroll.

```css
@keyframes ticker-scroll {
  0%   { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
.animate-ticker { animation: ticker-scroll 30s linear infinite; }
```

### Roster Intersection (Frontend)

The frontend handles matching games to the user's roster because:
1. The SSE stream is intentionally user-agnostic — one stream for all users
2. `FantasyRosterEntry.teamAbbr` maps directly to `LiveGame.awayTeam` / `homeTeam`
3. The intersection is a simple `Set.has()` check — no backend involvement needed

Fantasy point sum per highlighted game:
```
sum of playerLivePoints[id] for each id in rosterPlayerIds
    that appears in that game's playerLivePoints map
```

---

## Edge Cases

| Scenario | Behavior |
|----------|----------|
| Off-season | Sleeper stats call skipped; ESPN returns no events; banner hidden |
| No games today | ESPN events filtered to today; empty result → banner hidden |
| Player on bye | Their team not in any active game → no highlight, no pts |
| SSE connection drops | Browser `EventSource` auto-reconnects (~3s); HTTP snapshot on mount prevents blank state during gap |
| User not logged in | `useRosterTeams` returns empty sets; banner shows all games, no highlights |
| ESPN API down | Spring catches exception, logs warning, skips broadcast; cache retains last known data |
| Sleeper API down | `playerLivePoints` stays empty for that tick; game scores still display normally |
| `sleeper_id` null for a player | Filtered out in `getSleeperIdsByTeam()` query; player has no live points entry |

---

## Implementation Phases

### Phase 1 — Backend scaffold
- `@EnableScheduling`, scheduler thread pool
- `LiveGameDto`, `LiveGameCache`, `LiveGameController`
- `LiveGameFetcher` with ESPN only (Sleeper stubbed)
- CORS update
- **Checkpoint:** `curl http://localhost:8080/live/games` returns game array

### Phase 2 — Sleeper integration
- `getSleeperIdsByTeam()` in `NflPlayerRepository`
- `fetchSleeperState()` + `fetchSleeperStats()` in `LiveGameFetcher`
- Wire `playerLivePoints` into DTO construction
- **Checkpoint:** games include populated `playerLivePoints` on game day

### Phase 3 — Frontend banner (no highlights yet)
- `LiveGame` interface + `getLiveGamesSnapshot()` in `api.ts`
- `useLiveGames` hook
- CSS animation in `styles.css`
- `LiveTickerBanner` component (games display + scrolling)
- Mount in `__root.tsx`
- **Checkpoint:** banner scrolls with live data; SSE pushes visible in DevTools → Network → EventStream

### Phase 4 — Roster highlights + live points
- `useRosterTeams` hook
- Wire into `__root.tsx` and pass to banner
- Highlight logic + "Your pts" sum in banner
- **Checkpoint:** logged-in user sees gold border on games with their players + live point total
