import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Github,
  ListChecks,
  Radio,
  ShieldHalf,
  Trophy,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const Route = createFileRoute('/about')({
  component: AboutPage,
})

// ─── Content ──────────────────────────────────────────────────────────────

interface Feature {
  icon: LucideIcon
  title: string
  description: string
}

const FEATURES: Array<Feature> = [
  {
    icon: Trophy,
    title: 'Native leagues, start to finish',
    description:
      'Create a league, run a live snake or linear draft, set weekly lineups and propose trades — all with real NFL data behind it.',
  },
  {
    icon: Radio,
    title: 'Live scoring',
    description:
      'In-progress NFL games stream in via polling, so matchup scores and your starters’ fantasy points update while games are still being played.',
  },
  {
    icon: Users,
    title: 'Import an existing league',
    description:
      'Already play on Sleeper or ESPN? Link that account and bring the league, rosters and schedule over instead of starting from scratch.',
  },
  {
    icon: Brain,
    title: 'ML-driven projections',
    description:
      'A separate Python service trains on historical box scores to produce weekly player projections, surfaced right on matchups and rosters.',
  },
]

interface StackItem {
  label: string
  items: Array<string>
}

const STACK: Array<StackItem> = [
  { label: 'Frontend', items: ['React 19', 'TypeScript', 'Vite', 'TanStack Router', 'Tailwind CSS v4'] },
  { label: 'Backend', items: ['Spring Boot 3 / Java 21', 'JdbcTemplate', 'PostgreSQL', 'Flyway'] },
  { label: 'Data & ML', items: ['Python pipeline', 'nflverse', 'Sleeper API', 'scheduled projections'] },
  { label: 'Auth', items: ['JWT', 'Google OAuth'] },
]

function AboutPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between gap-4 mb-10 flex-wrap">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-base text-gray-500 hover:text-gray-300 transition-colors"
          >
            <ArrowLeft size={16} />
            Back to app
          </Link>
          <nav className="flex items-center gap-3">
            <Link
              to="/tutorial"
              className="inline-flex items-center gap-2 text-base font-semibold text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2.5 rounded-xl transition-colors"
            >
              <ListChecks size={18} className="text-green-400" />
              How it works
            </Link>
            <Link
              to="/team"
              className="inline-flex items-center gap-2 text-base font-semibold text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2.5 rounded-xl transition-colors"
            >
              <Users size={18} className="text-green-400" />
              Meet the team
            </Link>
          </nav>
        </div>

        {/* ─── Hero ─────────────────────────────────────────────────── */}
        <div className="text-center mb-14">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-500/10 border border-green-500/20 mb-5">
            <ShieldHalf size={28} className="text-green-400" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Start or Bench
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto leading-relaxed">
            A full-stack fantasy football platform, built as a university capstone project.
            Real NFL data, live scores and an ML projection engine, wrapped in a single clean app.
          </p>
        </div>

        {/* ─── Problem / solution ──────────────────────────────────── */}
        <section className="mb-14">
          <div className="grid sm:grid-cols-2 gap-5">
            <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6">
              <h2 className="text-base font-bold uppercase tracking-wide text-green-400 mb-3">
                The problem
              </h2>
              <p className="text-gray-300 text-base leading-relaxed">
                Fantasy football tools are usually one of two things: a bloated, ad-heavy
                mainstream host, or a spreadsheet. Neither makes it easy to see live scoring,
                trustworthy projections and roster moves in one place without juggling tabs.
              </p>
            </div>
            <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6">
              <h2 className="text-base font-bold uppercase tracking-wide text-green-400 mb-3">
                The approach
              </h2>
              <p className="text-gray-300 text-base leading-relaxed">
                Start or Bench pairs a typed React frontend with a Spring Boot API and its own
                data pipeline, so draft, trade, lineup and live-score logic all share one source
                of truth — real NFL stats, not placeholders.
              </p>
            </div>
          </div>
        </section>

        {/* ─── Features ────────────────────────────────────────────── */}
        <section className="mb-14">
          <h2 className="text-xl font-bold mb-5">What it does</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="bg-gray-800 border border-gray-700 rounded-xl p-5 flex gap-4"
              >
                <div className="flex-shrink-0 p-2.5 rounded-lg bg-gray-700 text-green-400 h-fit">
                  <Icon size={20} />
                </div>
                <div>
                  <h3 className="font-semibold text-white text-lg mb-1">{title}</h3>
                  <p className="text-base text-gray-400 leading-relaxed">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── Architecture diagram ────────────────────────────────── */}
        <section className="mb-14">
          <h2 className="text-xl font-bold mb-5">How it's put together</h2>
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-4 sm:p-6 overflow-x-auto">
            <img
              src="/architecture-diagram.jpg"
              alt="Architecture diagram: the React frontend talks to the Spring Boot API, which reads and writes PostgreSQL over JDBC and is hosted on Railway alongside the database and Python services. A Google Colab ML pipeline (Pandas, Apache Spark) pulls stats from SportsData.io and nfl_read_py to produce fantasy point projections, and a separate scheduled stats-update service keeps the API's data current."
              className="w-full min-w-[640px] rounded-lg"
            />
          </div>
        </section>

        {/* ─── Tech stack ──────────────────────────────────────────── */}
        <section className="mb-14">
          <h2 className="text-xl font-bold mb-5">Technologies</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STACK.map(({ label, items }) => (
              <div key={label} className="bg-gray-800 border border-gray-700 rounded-xl p-4">
                <p className="text-sm font-bold uppercase tracking-wide text-green-400 mb-2.5">
                  {label}
                </p>
                <ul className="space-y-1.5">
                  {items.map((item) => (
                    <li key={item} className="text-base text-gray-300">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* ─── CTA ─────────────────────────────────────────────────── */}
        <section className="text-center pt-6 pb-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 bg-green-500 hover:bg-green-600 text-gray-950 font-semibold text-lg px-6 py-3 rounded-xl transition-colors"
          >
            Sign in and take a look
            <ArrowRight size={18} />
          </Link>
          <div className="mt-6">
            <a
              href="https://github.com/StartOrBench"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-base text-gray-500 hover:text-gray-300 transition-colors"
            >
              <Github size={16} />
              View the source
            </a>
          </div>
        </section>
      </div>
    </div>
  )
}
