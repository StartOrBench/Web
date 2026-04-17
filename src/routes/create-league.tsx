import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  Trophy,
  ChevronRight,
  ChevronLeft,
  Check,
  Settings,
  Users,
  ClipboardList,
} from 'lucide-react'
import type { UserDto } from '@/lib/api'

export const Route = createFileRoute('/create-league')({
  component: CreateLeaguePage,
})

function getStoredUser(): UserDto | null {
  try {
    const raw = localStorage.getItem('user')
    return raw ? (JSON.parse(raw) as UserDto) : null
  } catch {
    return null
  }
}

// ── Form state shape ──────────────────────────────────────────────────────────

interface LeagueFormData {
  // Step 1 – League Details
  leagueName: string
  season: string
  numTeams: string
  rosterSize: string
  // Step 2 – League Settings
  scoringType: 'PPR' | 'Half-PPR' | 'Standard'
  platform: string
  draftType: string
  // Step 3 – Your Team
  teamName: string
  ownerName: string
}

const defaultForm: LeagueFormData = {
  leagueName: '',
  season: '2025',
  numTeams: '12',
  rosterSize: '15',
  scoringType: 'PPR',
  platform: 'Sleeper',
  draftType: 'Snake',
  teamName: '',
  ownerName: '',
}

// ── Step metadata ─────────────────────────────────────────────────────────────

const STEPS = [
  { label: 'League Details', icon: Trophy },
  { label: 'Settings', icon: Settings },
  { label: 'Your Team', icon: Users },
  { label: 'Review', icon: ClipboardList },
] as const

// ── Page component ────────────────────────────────────────────────────────────

export default function CreateLeaguePage() {
  const navigate = useNavigate()
  const user = getStoredUser()

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<LeagueFormData>({
    ...defaultForm,
    ownerName: user ? `${user.firstName} ${user.lastName}`.trim() : '',
  })
  const [submitted, setSubmitted] = useState(false)

  if (!user) {
    navigate({ to: '/login' })
    return null
  }

  function set<K extends keyof LeagueFormData>(field: K) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
  }

  function setScoringType(value: LeagueFormData['scoringType']) {
    setForm((prev) => ({ ...prev, scoringType: value }))
  }

  function canAdvance() {
    if (step === 0) return form.leagueName.trim() !== '' && form.season.trim() !== ''
    if (step === 2) return form.teamName.trim() !== '' && form.ownerName.trim() !== ''
    return true
  }

  function handleSubmit() {
    // TODO: wire to POST /fantasyLeagues and POST /user-teams once backend endpoints exist
    console.log('Creating league:', form)
    setSubmitted(true)
  }

  if (submitted) {
    return <SuccessScreen leagueName={form.leagueName} teamName={form.teamName} onDone={() => navigate({ to: '/profile' })} />
  }

  return (
    <div className="min-h-screen bg-gray-950 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">

        {/* ── Page header ── */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Trophy size={22} className="text-green-400" />
            Create New League
          </h1>
          <p className="text-sm text-gray-400 mt-1">Set up your fantasy league and team in just a few steps.</p>
        </div>

        {/* ── Step progress indicator ── */}
        <StepIndicator currentStep={step} />

        {/* ── Step content card ── */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-lg mt-6">
          {step === 0 && <StepLeagueDetails form={form} set={set} />}
          {step === 1 && <StepLeagueSettings form={form} set={set} setScoringType={setScoringType} />}
          {step === 2 && <StepYourTeam form={form} set={set} />}
          {step === 3 && <StepReview form={form} />}
        </div>

        {/* ── Navigation buttons ── */}
        <div className="flex items-center justify-between mt-6">
          <button
            onClick={() => (step === 0 ? navigate({ to: '/profile' }) : setStep(step - 1))}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
          >
            <ChevronLeft size={16} />
            {step === 0 ? 'Cancel' : 'Back'}
          </button>

          {step < STEPS.length - 1 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!canAdvance()}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              Next
              <ChevronRight size={16} />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              className="flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
            >
              <Check size={16} />
              Create League
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Step progress indicator ───────────────────────────────────────────────────

function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="flex items-center gap-0">
      {STEPS.map(({ label, icon: Icon }, i) => {
        const done = i < currentStep
        const active = i === currentStep
        return (
          <div key={label} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1 min-w-[56px]">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                  done
                    ? 'bg-green-600 border-green-600 text-white'
                    : active
                      ? 'bg-gray-800 border-green-500 text-green-400'
                      : 'bg-gray-800 border-gray-600 text-gray-500'
                }`}
              >
                {done ? <Check size={16} /> : <Icon size={16} />}
              </div>
              <span
                className={`text-xs font-medium hidden sm:block ${
                  active ? 'text-green-400' : done ? 'text-gray-300' : 'text-gray-600'
                }`}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mb-5 mx-1 rounded ${i < currentStep ? 'bg-green-600' : 'bg-gray-700'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Step 1: League Details ────────────────────────────────────────────────────

interface StepProps {
  form: LeagueFormData
  set: <K extends keyof LeagueFormData>(field: K) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void
}

function StepLeagueDetails({ form, set }: StepProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="League Details"
        description="Give your league a name and configure its basic structure."
      />

      <FormField label="League Name" required>
        <input
          type="text"
          value={form.leagueName}
          onChange={set('leagueName')}
          placeholder="e.g. Friday Night Footballers"
          className={inputCls}
        />
      </FormField>

      <FormField label="Season">
        <input
          type="number"
          value={form.season}
          onChange={set('season')}
          min={2020}
          max={2030}
          className={inputCls}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-4">
        <FormField label="Number of Teams">
          <select value={form.numTeams} onChange={set('numTeams')} className={inputCls}>
            {[8, 10, 12, 14, 16].map((n) => (
              <option key={n} value={n}>{n} teams</option>
            ))}
          </select>
        </FormField>

        <FormField label="Roster Size">
          <select value={form.rosterSize} onChange={set('rosterSize')} className={inputCls}>
            {[12, 13, 14, 15, 16, 17, 18].map((n) => (
              <option key={n} value={n}>{n} players</option>
            ))}
          </select>
        </FormField>
      </div>
    </div>
  )
}

// ── Step 2: League Settings ───────────────────────────────────────────────────

interface StepSettingsProps extends StepProps {
  setScoringType: (v: LeagueFormData['scoringType']) => void
}

const scoringOptions: { value: LeagueFormData['scoringType']; label: string; desc: string }[] = [
  { value: 'PPR', label: 'PPR', desc: 'Full point per reception' },
  { value: 'Half-PPR', label: 'Half-PPR', desc: '0.5 points per reception' },
  { value: 'Standard', label: 'Standard', desc: 'No reception points' },
]

function StepLeagueSettings({ form, set, setScoringType }: StepSettingsProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="League Settings"
        description="Choose your scoring format, hosting platform, and draft style."
      />

      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Scoring Type</p>
        <div className="grid grid-cols-3 gap-3">
          {scoringOptions.map(({ value, label, desc }) => (
            <button
              key={value}
              type="button"
              onClick={() => setScoringType(value)}
              className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-sm font-semibold transition-colors ${
                form.scoringType === value
                  ? 'border-green-500 bg-green-600/10 text-green-400'
                  : 'border-gray-600 bg-gray-900 text-gray-400 hover:border-gray-500 hover:text-gray-200'
              }`}
            >
              {label}
              <span className="text-xs font-normal text-gray-500">{desc}</span>
            </button>
          ))}
        </div>
      </div>

      <FormField label="Platform">
        <select value={form.platform} onChange={set('platform')} className={inputCls}>
          {['Sleeper', 'ESPN', 'Yahoo', 'Other'].map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </FormField>

      <FormField label="Draft Type">
        <select value={form.draftType} onChange={set('draftType')} className={inputCls}>
          {['Snake', 'Auction', 'Linear'].map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </FormField>
    </div>
  )
}

// ── Step 3: Your Team ─────────────────────────────────────────────────────────

function StepYourTeam({ form, set }: StepProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="Your Team"
        description="What's your team called? You can always change this later."
      />

      <FormField label="Team Name" required>
        <input
          type="text"
          value={form.teamName}
          onChange={set('teamName')}
          placeholder="e.g. The Touchdown Bandits"
          className={inputCls}
        />
      </FormField>

      <FormField label="Owner Name" required>
        <input
          type="text"
          value={form.ownerName}
          onChange={set('ownerName')}
          placeholder="Your name"
          className={inputCls}
        />
      </FormField>
    </div>
  )
}

// ── Step 4: Review ────────────────────────────────────────────────────────────

function StepReview({ form }: { form: LeagueFormData }) {
  const rows: { label: string; value: string }[] = [
    { label: 'League Name', value: form.leagueName },
    { label: 'Season', value: form.season },
    { label: 'Teams', value: `${form.numTeams} teams` },
    { label: 'Roster Size', value: `${form.rosterSize} players` },
    { label: 'Scoring', value: form.scoringType },
    { label: 'Platform', value: form.platform },
    { label: 'Draft Type', value: form.draftType },
    { label: 'Your Team', value: form.teamName },
    { label: 'Owner', value: form.ownerName },
  ]

  return (
    <div className="space-y-5">
      <StepHeader
        title="Review & Confirm"
        description="Everything look good? Hit Create League to finish."
      />

      <div className="divide-y divide-gray-700 rounded-xl overflow-hidden border border-gray-700">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between px-4 py-3 bg-gray-900">
            <span className="text-sm text-gray-400">{label}</span>
            <span className="text-sm font-semibold text-white">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Success screen ────────────────────────────────────────────────────────────

function SuccessScreen({
  leagueName,
  teamName,
  onDone,
}: {
  leagueName: string
  teamName: string
  onDone: () => void
}) {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="bg-gray-800 border border-gray-700 rounded-2xl p-8 max-w-md w-full text-center shadow-lg">
        <div className="w-16 h-16 rounded-full bg-green-600/20 border-2 border-green-500 flex items-center justify-center mx-auto mb-4">
          <Check size={28} className="text-green-400" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">League Created!</h2>
        <p className="text-gray-400 text-sm mb-1">
          <span className="text-white font-semibold">{leagueName}</span> is ready to go.
        </p>
        <p className="text-gray-400 text-sm mb-6">
          Your team <span className="text-white font-semibold">{teamName}</span> has been added.
        </p>
        <button
          onClick={onDone}
          className="w-full py-2.5 text-sm font-semibold text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
        >
          Go to Profile
        </button>
      </div>
    </div>
  )
}

// ── Shared helpers ────────────────────────────────────────────────────────────

const inputCls =
  'w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors'

function FormField({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
        {label}
        {required && <span className="text-green-500 ml-0.5">*</span>}
      </p>
      {children}
    </div>
  )
}

function StepHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="pb-2 border-b border-gray-700">
      <h2 className="text-lg font-bold text-white">{title}</h2>
      <p className="text-sm text-gray-400 mt-0.5">{description}</p>
    </div>
  )
}
