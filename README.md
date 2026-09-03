# Start or Bench — Web

The frontend for **Start or Bench**, a fantasy-football capstone app. It's a React 19 SPA
(Vite + TypeScript) that talks to the Spring Boot backend in the sibling `springapi/` directory.

> Working on the code with an AI agent? See [`CLAUDE.md`](./CLAUDE.md) for architecture,
> conventions, and current gotchas.

## Prerequisites

- Node.js 20+ and npm
- The `springapi/` backend running locally (default `http://localhost:8080`)

## Setup

```bash
npm install
npm run dev        # dev server on http://localhost:3000
```

### Environment variables

Create a `.env` (or `.env.local`) in this directory:

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080` | Base URL of the Spring backend |
| `VITE_GOOGLE_CLIENT_ID` | *(empty)* | Google OAuth client ID for "Sign in with Google" |

Both are read via `import.meta.env` (`src/lib/api.ts` and `src/main.tsx`).

## Scripts

```bash
npm run dev       # Vite dev server (port 3000)
npm run build     # production build + type-check (vite build && tsc)
npm run preview   # preview a production build
npm test          # run tests (Vitest)
npm run lint      # ESLint
npm run format    # Prettier
npm run check     # prettier --write . && eslint --fix
```

## Tech stack

- **React 19** + **Vite 7**, **TypeScript** (strict)
- **TanStack Router** — file-based routing (`src/routes/`); the route tree is generated at
  `src/routeTree.gen.ts` (don't hand-edit it)
- **Tailwind CSS v4** + **shadcn/ui** ("new-york" style, zinc base)
- **lucide-react** icons, **TanStack Table**, **react-grid-layout**
- **Vitest** + React Testing Library for tests

## Project structure

```
src/
  routes/            file-based pages; __root.tsx is the layout
  components/        feature components
  components/ui/     shadcn primitives + shared presentational components
  context/           AuthContext (use the useAuth() hook)
  lib/               api.ts (backend calls), auth.ts (session), utils.ts (cn helper)
  data/              dummy data (being migrated to the real API)
```

Auth: sign in with a password or Google; both yield an app JWT. Read the current user with
`useAuth()`, and make authenticated requests through `apiFetch()` in `src/lib/api.ts`.

## Related

- `springapi/` — Spring Boot REST backend (see its `CLAUDE.md` for the API contract)
- `database_local/` — local database setup
