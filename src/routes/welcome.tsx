import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  Check,
  Loader2,
  Trophy,
} from 'lucide-react'
import { updateUser as saveUser } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { dismissProfileSetup, needsProfileSetup } from '@/lib/auth'
import JoinByCodeCard from '@/components/JoinByCodeCard'
import PendingInvitesCard from '@/components/PendingInvitesCard'

interface WelcomeSearch {
  /** Where to land once setup is done — same same-origin rule as `/login`. */
  redirect?: string
}

export const Route = createFileRoute('/welcome')({
  validateSearch: (search: Record<string, unknown>): WelcomeSearch => ({
    redirect:
      typeof search.redirect === 'string' &&
      search.redirect.startsWith('/') &&
      !search.redirect.startsWith('//')
        ? search.redirect
        : undefined,
  }),
  component: WelcomePage,
})

// ─── Validation ───────────────────────────────────────────────────────────────
// The database only enforces uniqueness (`username TEXT unique NOT NULL`), so
// the shape rules are ours. They're deliberately narrow: usernames show up in
// league rosters and invite links, where spaces and punctuation cause trouble.

const MIN_LENGTH = 3
const MAX_LENGTH = 20
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]+$/

function usernameError(username: string): string | null {
  const value = username.trim()
  if (!value) return 'Pick a username to continue.'
  if (value.length < MIN_LENGTH)
    return `Usernames are at least ${MIN_LENGTH} characters.`
  if (value.length > MAX_LENGTH)
    return `Usernames are at most ${MAX_LENGTH} characters.`
  if (!USERNAME_PATTERN.test(value)) {
    return 'Use only letters, numbers, hyphens and underscores.'
  }
  // Reserved so a chosen name can never be mistaken for the placeholder that
  // marks an account as needing setup — see `needsProfileSetup` in lib/auth.
  if (value.toLowerCase().startsWith('google_')) {
    return 'Usernames can’t start with "google_".'
  }
  return null
}

/** A first guess from the Google profile, so most people can just hit Continue. */
function suggestUsername(
  firstName: string,
  lastName: string,
  email: string,
): string {
  const fromName = `${firstName}${lastName}`.replace(/[^a-zA-Z0-9_-]/g, '')
  const candidate =
    fromName || email.split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '')
  return candidate.slice(0, MAX_LENGTH).toLowerCase()
}

function WelcomePage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const { user, isAuthenticated, updateUser } = useAuth()
  // Landing here without a session sends the user to /login with a redirect
  // back to /welcome, so `redirect` can point at this page. Following it after
  // setup would bounce straight back here and loop, so it's dropped.
  const destination = redirect && redirect !== '/welcome' ? redirect : '/'

  const [username, setUsername] = useState('')
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  // After the username step, most new sign-ups are someone whose commissioner
  // is already using the app, so give them one more beat to join before
  // dropping them on an empty dashboard.
  const [step, setStep] = useState<'username' | 'join'>('username')

  // Seeded from the Google profile once it's available. Keyed on the user id so
  // it doesn't overwrite what someone has already typed on every render.
  useEffect(() => {
    if (!user) return
    setUsername(suggestUsername(user.firstName, user.lastName, user.email))
  }, [user?.id])

  // This page is only reachable with a session, and only until a username has
  // been chosen — otherwise it's a dead end that re-asks a settled question.
  // Gated on `step` so saving the username (which flips `needsProfileSetup`)
  // doesn't skip straight past the join step below.
  useEffect(() => {
    if (!isAuthenticated) {
      navigate({
        to: '/login',
        search: { redirect: '/welcome' },
        replace: true,
      })
      return
    }
    if (step === 'username' && user && !needsProfileSetup(user)) {
      navigate({ to: destination, replace: true })
    }
  }, [isAuthenticated, user, destination, navigate, step])

  const validationError = usernameError(username)
  const showError = touched ? validationError : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!user || validationError) return

    setSaving(true)
    setServerError(null)
    const result = await saveUser(user.id, {
      username: username.trim(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    })
    setSaving(false)

    if (!result.ok) {
      setServerError(result.error)
      return
    }

    updateUser(result.user)
    setStep('join')
  }

  function handleSkip() {
    dismissProfileSetup()
    setStep('join')
  }

  function handleContinue() {
    navigate({ to: destination, replace: true })
  }

  if (!user) return null

  if (step === 'join') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-500/10 border border-green-500/20 mb-4">
              <Trophy size={28} className="text-green-400" />
            </div>
            <h1 className="text-2xl font-black text-white">
              Were you invited to a league?
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              A lot of new sign-ups are here because their commissioner already
              uses Start or Bench. If that's you, join now — otherwise you can
              always do this later from the Join League page.
            </p>
          </div>

          <JoinByCodeCard />
          <PendingInvitesCard hideWhenEmpty />

          <button
            type="button"
            onClick={handleContinue}
            className="w-full inline-flex items-center justify-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition-colors"
          >
            Skip for now
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-500/10 border border-green-500/20 mb-4">
            <Trophy size={28} className="text-green-400" />
          </div>
          <h1 className="text-2xl font-black text-white">
            Welcome{user.firstName ? `, ${user.firstName}` : ''}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            One last thing — pick the username your leagues will see you by.
          </p>
        </div>

        {/* Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-xl"
        >
          <label
            htmlFor="username"
            className="block text-sm font-medium text-gray-300 mb-2"
          >
            Username
          </label>
          <div className="relative">
            <AtSign
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
            />
            <input
              id="username"
              name="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                setServerError(null)
              }}
              onBlur={() => setTouched(true)}
              autoFocus
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={MAX_LENGTH}
              aria-invalid={!!(showError || serverError)}
              aria-describedby="username-help"
              placeholder="fieldgeneral"
              className="w-full h-11 pl-9 pr-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder:text-gray-600 focus:outline-none focus:border-green-500/60 focus:ring-1 focus:ring-green-500/40 transition-colors"
            />
          </div>

          <p id="username-help" className="mt-2 text-xs text-gray-500">
            {MIN_LENGTH}–{MAX_LENGTH} characters. Letters, numbers, hyphens and
            underscores.
          </p>

          {showError && (
            <div className="flex items-start gap-2 p-3 mt-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{showError}</span>
            </div>
          )}

          {serverError && (
            <div className="flex items-start gap-2 p-3 mt-4 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-300 text-sm">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving || !!validationError}
            className="w-full h-11 mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Check size={16} />
                Continue
              </>
            )}
          </button>

          {/* Without this the page is a trap whenever the save fails — the
              redirect guard sends an unset-up user straight back here. */}
          <button
            type="button"
            onClick={handleSkip}
            disabled={saving}
            className="w-full mt-3 inline-flex items-center justify-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 disabled:hover:text-gray-500 transition-colors"
          >
            Skip for now
            <ArrowRight size={14} />
          </button>
        </form>

        <p className="text-center text-xs text-gray-600 mt-4">
          Signed in as {user.email}
        </p>
      </div>
    </div>
  )
}
