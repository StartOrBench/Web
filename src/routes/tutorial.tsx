import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowLeftRight,
  Download,
  Gauge,
  KeyRound,
  ListChecks,
  LogIn,
  Radio,
  Search,
  ShieldHalf,
  Sparkles,
  Trophy,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const Route = createFileRoute('/tutorial')({
  component: TutorialPage,
})

// ─── Content ──────────────────────────────────────────────────────────────

interface Step {
  icon: LucideIcon
  title: string
  description: string
}

const STEPS: Array<Step> = [
  {
    icon: LogIn,
    title: 'Sign in with Google',
    description:
      'One click creates your account. First-timers pick a username, then land on the dashboard.',
  },
  {
    icon: Trophy,
    title: 'Get into a league',
    description:
      'Create a league and configure roster/scoring, join one with an invite code, or import your existing Sleeper or ESPN league.',
  },
  {
    icon: ListChecks,
    title: 'Draft your team',
    description:
      'When the commissioner starts the draft, make your picks as your turn comes up in a live snake or linear draft.',
  },
  {
    icon: ShieldHalf,
    title: 'Set your lineup',
    description:
      'On My Team, drag players into starting slots or hit Optimize Lineup to auto-fill your highest-projected starters. Save when you’re happy — nothing locks in until you do.',
  },
  {
    icon: Gauge,
    title: 'Track your week',
    description:
      'The dashboard shows your record, points for, and projected score. A live ticker updates scores and your starters’ points while games are in progress.',
  },
  {
    icon: Search,
    title: 'Scout players',
    description:
      'Search any NFL player on the Players page to check season stats and injury status, roster or not.',
  },
  {
    icon: ArrowLeftRight,
    title: 'Make moves',
    description:
      'Propose a trade with another team in your league; they accept, decline, or let it expire.',
  },
]

const SHORTCUTS = [
  { icon: Radio, label: 'Live scoring', description: 'updates automatically during games — no refresh needed' },
  { icon: Download, label: 'Import', description: 'bring a league over from Sleeper or ESPN at any time' },
  { icon: KeyRound, label: 'Join', description: 'use an invite code or accept a pending invite' },
  { icon: Sparkles, label: 'Guided tour', description: 'replay it anytime from the help icon in the header' },
]

function TutorialPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <Link
          to="/about"
          className="inline-flex items-center gap-2 text-base font-semibold text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2.5 rounded-xl transition-colors mb-8"
        >
          <ArrowLeft size={18} className="text-green-400" />
          Back to about
        </Link>

        <div className="text-center mb-14">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            How it works
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto leading-relaxed">
            A quick walkthrough of using Start or Bench, from sign-in to game day.
          </p>
        </div>

        {/* ─── Steps ──────────────────────────────────────────────────── */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 sm:p-8">
          <ol className="space-y-0">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-5">
                <div className="flex flex-col items-center">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-gray-700 border border-gray-600 text-green-400 font-bold text-base flex-shrink-0">
                    {index + 1}
                  </div>
                  {index < STEPS.length - 1 && (
                    <div className="w-px flex-1 bg-gray-700 my-1" />
                  )}
                </div>
                <div className="pb-8 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <step.icon size={18} className="text-green-400 flex-shrink-0" />
                    <h2 className="font-semibold text-white text-lg">{step.title}</h2>
                  </div>
                  <p className="text-base text-gray-400 leading-relaxed">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* ─── Good to know ───────────────────────────────────────────── */}
        <section className="mt-10">
          <h2 className="text-xl font-bold mb-5">Good to know</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {SHORTCUTS.map(({ icon: Icon, label, description }) => (
              <div
                key={label}
                className="bg-gray-800 border border-gray-700 rounded-xl p-4 flex gap-3"
              >
                <div className="flex-shrink-0 p-2 rounded-lg bg-gray-700 text-green-400 h-fit">
                  <Icon size={16} />
                </div>
                <div>
                  <p className="text-base font-semibold text-white">{label}</p>
                  <p className="text-base text-gray-400 leading-relaxed">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
