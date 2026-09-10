import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  Lock,
  Sliders,
  Trophy,
  Users,
} from 'lucide-react'
import type {
  CreateLeagueRequest,
  JoinPolicy,
  RosterPreset,
  ScoringPreset,
  Visibility,
} from '@/lib/api'
import { createLeague } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'

export const Route = createFileRoute('/create-league')({
  component: CreateLeaguePage,
})

// ── Form state shape ──────────────────────────────────────────────────────────
// Mirrors CreateLeagueRequest, except `season` stays a string so the number input
// can be cleared while typing. It's parsed and validated on submit.

interface LeagueFormData {
  leagueName: string
  season: string
  numTeams: number
  rosterPreset: RosterPreset
  scoringPreset: ScoringPreset
  visibility: Visibility
  joinPolicy: JoinPolicy
  commissionerTeamName: string
}

const CURRENT_YEAR = new Date().getFullYear()

const defaultForm: LeagueFormData = {
  leagueName: '',
  season: String(CURRENT_YEAR),
  numTeams: 12,
  rosterPreset: 'STANDARD',
  scoringPreset: 'FULL_PPR',
  visibility: 'PRIVATE',
  joinPolicy: 'COMMISSIONER_INVITE',
  commissionerTeamName: '',
}

// ── Enum option metadata ──────────────────────────────────────────────────────
// `value` must match the backend enum constant exactly; only the copy is ours.

interface Option<T> {
  value: T
  label: string
  desc: string
}

const rosterOptions: Array<Option<RosterPreset>> = [
  { value: 'STANDARD', label: 'Standard', desc: 'One QB, single flex spot' },
  { value: 'SUPERFLEX', label: 'Superflex', desc: 'Flex spot can start a second QB' },
]

const scoringOptions: Array<Option<ScoringPreset>> = [
  { value: 'STANDARD', label: 'Standard', desc: 'No points per reception' },
  { value: 'HALF_PPR', label: 'Half PPR', desc: '0.5 points per reception' },
  { value: 'FULL_PPR', label: 'Full PPR', desc: '1 point per reception' },
]

const visibilityOptions: Array<Option<Visibility>> = [
  { value: 'PRIVATE', label: 'Private', desc: 'Only members can see this league' },
  { value: 'PUBLIC', label: 'Public', desc: 'Anyone on StartorBench can browse it' },
]

const joinPolicyOptions: Array<Option<JoinPolicy>> = [
  {
    value: 'COMMISSIONER_INVITE',
    label: 'Invite Only',
    desc: 'You approve every manager who joins',
  },
  { value: 'OPEN', label: 'Open', desc: 'Anyone can join while spots remain' },
]

// ── Step metadata ─────────────────────────────────────────────────────────────

const STEPS = [
  { label: 'League Details', icon: Trophy },
  { label: 'Rules', icon: Sliders },
  { label: 'Access', icon: Lock },
  { label: 'Your Team', icon: Users },
  { label: 'Review', icon: ClipboardList },
] as const

const REVIEW_STEP = STEPS.length - 1

// ── Validation ────────────────────────────────────────────────────────────────

/** The backend requires a non-blank name and a positive season/team count. */
function seasonError(season: string): string | null {
  const parsed = Number(season)
  if (!season.trim()) return 'Season is required.'
  if (!Number.isInteger(parsed) || parsed <= 0) return 'Season must be a whole year.'
  if (parsed < 2020 || parsed > CURRENT_YEAR + 1) {
    return `Season must be between 2020 and ${CURRENT_YEAR + 1}.`
  }
  return null
}

function stepIsComplete(step: number, form: LeagueFormData): boolean {
  if (step === 0) return form.leagueName.trim() !== '' && seasonError(form.season) === null
  if (step === 3) return form.commissionerTeamName.trim() !== ''
  return true // steps 1, 2 and 4 always have a valid selection
}

// ── Page component ────────────────────────────────────────────────────────────

function CreateLeaguePage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<LeagueFormData>(defaultForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Creating a league needs the commissioner's JWT, so unauthenticated visitors
  // are sent to login. Redirecting in an effect keeps render side-effect free.
  useEffect(() => {
    if (!user) navigate({ to: '/login', search: { redirect: '/create-league' } })
  }, [user, navigate])

  if (!user) return null

  function update<TField extends keyof LeagueFormData>(
    field: TField,
    value: LeagueFormData[TField],
  ) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setError(null)
  }

  async function handleSubmit() {
    const invalidSeason = seasonError(form.season)
    if (invalidSeason) {
      setError(invalidSeason)
      setStep(0)
      return
    }

    const request: CreateLeagueRequest = {
      leagueName: form.leagueName.trim(),
      season: Number(form.season),
      numTeams: form.numTeams,
      commissionerTeamNames: form.commissionerTeamName.trim(),
      visibility: form.visibility,
      joinPolicy: form.joinPolicy,
      rosterPreset: form.rosterPreset,
      scoringPreset: form.scoringPreset,
    }

    setSubmitting(true)
    setError(null)
    const result = await createLeague(request)

    if (result.ok) {
      // Hand the commissioner straight to league settings, where they can invite
      // managers and review the ruleset. `submitting` intentionally stays true so
      // the button can't be pressed twice while the navigation runs.
      navigate({
        to: '/leagues/$leagueId/settings',
        params: { leagueId: String(result.league.leagueId) },
        search: { created: true },
      })
      return
    }

    setSubmitting(false)
    setError(result.error)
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
          <p className="text-sm text-gray-400 mt-1">
            Set up your league as commissioner in just a few steps.
          </p>
        </div>

        {/* ── Step progress indicator ── */}
        <StepIndicator currentStep={step} />

        {/* ── Step content card ── */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-lg mt-6">
          {step === 0 && <StepLeagueDetails form={form} update={update} />}
          {step === 1 && <StepRules form={form} update={update} />}
          {step === 2 && <StepAccess form={form} update={update} />}
          {step === 3 && <StepYourTeam form={form} update={update} />}
          {step === 4 && <StepReview form={form} />}
        </div>

        {/* ── Submission error ── */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 mt-4 px-4 py-3 rounded-xl bg-red-950/60 border border-red-800 text-sm text-red-200"
          >
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* ── Navigation buttons ── */}
        <div className="flex items-center justify-between mt-6">
          <button
            type="button"
            onClick={() => (step === 0 ? navigate({ to: '/profile' }) : setStep(step - 1))}
            disabled={submitting}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            <ChevronLeft size={16} />
            {step === 0 ? 'Cancel' : 'Back'}
          </button>

          {step < REVIEW_STEP ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              disabled={!stepIsComplete(step, form)}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              Next
              <ChevronRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Creating…
                </>
              ) : (
                <>
                  <Check size={16} />
                  Create League
                </>
              )}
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
              <div
                className={`flex-1 h-0.5 mb-5 mx-1 rounded ${i < currentStep ? 'bg-green-600' : 'bg-gray-700'}`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Shared step props ─────────────────────────────────────────────────────────

interface StepProps {
  form: LeagueFormData
  update: <TField extends keyof LeagueFormData>(
    field: TField,
    value: LeagueFormData[TField],
  ) => void
}

// ── Step 1: League Details ────────────────────────────────────────────────────

function StepLeagueDetails({ form, update }: StepProps) {
  const invalidSeason = form.season.trim() === '' ? null : seasonError(form.season)

  return (
    <div className="space-y-5">
      <StepHeader
        title="League Details"
        description="Give your league a name and set its size."
      />

      <FormField label="League Name" required htmlFor="leagueName">
        <input
          id="leagueName"
          type="text"
          value={form.leagueName}
          onChange={(e) => update('leagueName', e.target.value)}
          placeholder="e.g. Friday Night Footballers"
          maxLength={80}
          className={inputCls}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-4">
        <FormField label="Season" required htmlFor="season">
          <input
            id="season"
            type="number"
            value={form.season}
            onChange={(e) => update('season', e.target.value)}
            min={2020}
            max={CURRENT_YEAR + 1}
            className={inputCls}
          />
          {invalidSeason && <p className="text-xs text-red-400 mt-1.5">{invalidSeason}</p>}
        </FormField>

        <FormField label="Number of Teams" htmlFor="numTeams">
          <select
            id="numTeams"
            value={form.numTeams}
            onChange={(e) => update('numTeams', Number(e.target.value))}
            className={inputCls}
          >
            {[4, 6, 8, 10, 12, 14, 16].map((n) => (
              <option key={n} value={n}>
                {n} teams
              </option>
            ))}
          </select>
        </FormField>
      </div>
    </div>
  )
}

// ── Step 2: Rules ─────────────────────────────────────────────────────────────

function StepRules({ form, update }: StepProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="League Rules"
        description="Pick a roster shape and scoring format. These set the league's starting lineup and point values."
      />

      <OptionGroup
        legend="Roster Format"
        options={rosterOptions}
        selected={form.rosterPreset}
        onSelect={(v) => update('rosterPreset', v)}
      />

      <OptionGroup
        legend="Scoring Format"
        options={scoringOptions}
        selected={form.scoringPreset}
        onSelect={(v) => update('scoringPreset', v)}
      />
    </div>
  )
}

// ── Step 3: Access ────────────────────────────────────────────────────────────

function StepAccess({ form, update }: StepProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="Access & Invites"
        description="Decide who can find your league and how managers get in."
      />

      <OptionGroup
        legend="Visibility"
        options={visibilityOptions}
        selected={form.visibility}
        onSelect={(v) => update('visibility', v)}
      />

      <OptionGroup
        legend="Join Policy"
        options={joinPolicyOptions}
        selected={form.joinPolicy}
        onSelect={(v) => update('joinPolicy', v)}
      />
    </div>
  )
}

// ── Step 4: Your Team ─────────────────────────────────────────────────────────

function StepYourTeam({ form, update }: StepProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="Your Team"
        description="As commissioner you get the first roster. What's it called?"
      />

      <FormField label="Team Name" required htmlFor="commissionerTeamName">
        <input
          id="commissionerTeamName"
          type="text"
          value={form.commissionerTeamName}
          onChange={(e) => update('commissionerTeamName', e.target.value)}
          placeholder="e.g. The Touchdown Bandits"
          maxLength={60}
          className={inputCls}
        />
      </FormField>
    </div>
  )
}

// ── Step 5: Review ────────────────────────────────────────────────────────────

function labelFor<T extends string>(options: Array<Option<T>>, value: T): string {
  return options.find((o) => o.value === value)?.label ?? value
}

function StepReview({ form }: { form: LeagueFormData }) {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'League Name', value: form.leagueName },
    { label: 'Season', value: form.season },
    { label: 'Teams', value: `${form.numTeams} teams` },
    { label: 'Roster Format', value: labelFor(rosterOptions, form.rosterPreset) },
    { label: 'Scoring', value: labelFor(scoringOptions, form.scoringPreset) },
    { label: 'Visibility', value: labelFor(visibilityOptions, form.visibility) },
    { label: 'Join Policy', value: labelFor(joinPolicyOptions, form.joinPolicy) },
    { label: 'Your Team', value: form.commissionerTeamName },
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
            <span className="text-sm font-semibold text-white text-right">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Shared helpers ────────────────────────────────────────────────────────────

const inputCls =
  'w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors'

/** Radio-style card picker for the backend's enum fields. */
function OptionGroup<T extends string>({
  legend,
  options,
  selected,
  onSelect,
}: {
  legend: string
  options: Array<Option<T>>
  selected: T
  onSelect: (value: T) => void
}) {
  return (
    <fieldset>
      <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
        {legend}
      </legend>
      <div className={`grid gap-3 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map(({ value, label, desc }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected === value}
            onClick={() => onSelect(value)}
            className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-sm font-semibold transition-colors ${
              selected === value
                ? 'border-green-500 bg-green-600/10 text-green-400'
                : 'border-gray-600 bg-gray-900 text-gray-400 hover:border-gray-500 hover:text-gray-200'
            }`}
          >
            {label}
            <span className="text-xs font-normal text-gray-500 text-center">{desc}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function FormField({
  label,
  required,
  htmlFor,
  children,
}: {
  label: string
  required?: boolean
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5"
      >
        {label}
        {required && <span className="text-green-500 ml-0.5">*</span>}
      </label>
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
