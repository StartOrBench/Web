import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Download,
  ExternalLink,
  Info,
  Loader2,
  Monitor,
  RotateCcw,
  Smartphone,
  Trophy,
} from 'lucide-react'
import type {
  FantasyLeague,
  ImportProvider,
  ImportRequest,
  ImportResult,
} from '@/lib/api'
import type { EspnHandoff } from '@/lib/espnHandoff'
import {
  getFantasyLeagueById,
  getFantasyTeamsByUser,
  importLeagues,
} from '@/lib/api'
import {
  buildBookmarklet,
  clearHandoff,
  peekHandoff,
  readHandoff,
  stashHandoff,
} from '@/lib/espnHandoff'
import { useAuth } from '@/context/AuthContext'

export const Route = createFileRoute('/import-league')({
  component: ImportLeaguePage,
})

// ── Provider metadata ─────────────────────────────────────────────────────────
// `id` must stay lowercase: it's sent as `provider` and matched against
// `FantasyProviderClient.providerName()`, which is lowercase on the Java side.

interface ProviderInfo {
  id: ImportProvider
  label: string
  scope: string
  blurb: string
  accent: string
  ring: string
}

const PROVIDERS: Array<ProviderInfo> = [
  {
    id: 'sleeper',
    label: 'Sleeper',
    scope: 'All of your leagues',
    blurb:
      'One username covers every league on your Sleeper account for the current season — they all come in at once.',
    accent: 'text-purple-400',
    ring: 'hover:border-purple-500/60 focus-visible:border-purple-500',
  },
  {
    id: 'espn',
    label: 'ESPN',
    scope: 'One league at a time',
    blurb:
      'ESPN has no way to list your leagues, so each one is imported by its id — plus two cookies from a signed-in espn.com session.',
    accent: 'text-red-400',
    ring: 'hover:border-red-500/60 focus-visible:border-red-500',
  },
]

// ── Form state ────────────────────────────────────────────────────────────────
// `espnLeagueId` stays a string so the number input can be cleared while typing;
// it's parsed on submit.

interface ImportFormData {
  sleeperUsername: string
  espnLeagueId: string
  swid: string
  espnS2: string
}

const emptyForm: ImportFormData = {
  sleeperUsername: '',
  espnLeagueId: '',
  swid: '',
  espnS2: '',
}

function formFromHandoff(handoff: EspnHandoff): ImportFormData {
  return {
    ...emptyForm,
    espnLeagueId: handoff.leagueId ?? '',
    swid: handoff.swid,
    espnS2: handoff.espnS2,
  }
}

// ── Validation ────────────────────────────────────────────────────────────────
// Only what the form can be sure of. The ESPN cookies are deliberately *not*
// required here: the server fills blank account fields from the credentials the
// user's last import saved, so pasting them again is only necessary the first
// time. If nothing is saved it answers 400 with that exact complaint, which the
// page shows as-is.

function formError(
  provider: ImportProvider,
  form: ImportFormData,
): string | null {
  if (provider === 'sleeper') {
    return form.sleeperUsername.trim() === ''
      ? 'Enter your Sleeper username.'
      : null
  }
  const leagueId = Number(form.espnLeagueId.trim())
  if (form.espnLeagueId.trim() === '') return 'Enter the ESPN league id.'
  if (!Number.isInteger(leagueId) || leagueId <= 0) {
    return 'The ESPN league id is the number in your league URL — digits only.'
  }
  return null
}

function buildRequest(
  provider: ImportProvider,
  form: ImportFormData,
): ImportRequest {
  if (provider === 'sleeper') {
    return { provider, sleeperUsername: form.sleeperUsername.trim() }
  }
  // Blank cookies are left off the body entirely rather than sent as empty
  // strings — only an absent field falls back to the saved profile.
  const swid = form.swid.trim()
  const espnS2 = form.espnS2.trim()
  return {
    provider,
    espnLeagueId: Number(form.espnLeagueId.trim()),
    // The server normalizes the SWID's braces and case, so whatever the user
    // pasted out of DevTools is fine as-is.
    ...(swid === '' ? {} : { swid }),
    ...(espnS2 === '' ? {} : { espnS2 }),
  }
}

// ── Page component ────────────────────────────────────────────────────────────

function ImportLeaguePage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  // ESPN cookies sent over by the phone bookmarklet/Shortcut: fresh in the URL
  // fragment, or parked before a detour through /login.
  const [handoff] = useState(
    () => readHandoff(window.location.hash) ?? peekHandoff(),
  )
  const [provider, setProvider] = useState<ImportProvider | null>(
    handoff ? 'espn' : null,
  )
  const [form, setForm] = useState<ImportFormData>(() =>
    handoff ? formFromHandoff(handoff) : emptyForm,
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  // Wipe the cookies from the address bar at once. Signed out, park them for
  // this tab, since the login redirect drops the fragment. Declared before the
  // redirect below so it runs first.
  useEffect(() => {
    if (!handoff) return
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      )
    }
    if (user) clearHandoff()
    else stashHandoff(handoff)
  }, [handoff, user])

  // Importing writes against the caller's JWT, so there's nothing to do here
  // without a session. Redirecting in an effect keeps render side-effect free.
  useEffect(() => {
    if (!user)
      navigate({ to: '/login', search: { redirect: '/import-league' } })
  }, [user, navigate])

  if (!user) return null

  function update<TField extends keyof ImportFormData>(
    field: TField,
    value: ImportFormData[TField],
  ) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setError(null)
  }

  function restart() {
    setProvider(null)
    setForm(emptyForm)
    setError(null)
    setResult(null)
  }

  async function handleSubmit() {
    if (!provider) return

    const invalid = formError(provider, form)
    if (invalid) {
      setError(invalid)
      return
    }

    setSubmitting(true)
    setError(null)
    const outcome = await importLeagues(buildRequest(provider, form))
    setSubmitting(false)

    if (outcome.ok) {
      setResult(outcome.result)
      return
    }
    setError(outcome.error)
  }

  const selected = PROVIDERS.find((p) => p.id === provider) ?? null

  return (
    <div className="min-h-screen bg-gray-950 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        {/* ── Page header ── */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Download size={22} className="text-green-400" />
            Import a League
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Bring a league you already play in over from Sleeper or ESPN —
            teams, standings and rosters come with it.
          </p>
        </div>

        {/* ── Content card ── */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-lg">
          {result ? (
            <ImportSummary
              provider={provider!}
              providerLabel={selected?.label ?? ''}
              result={result}
              userId={user.id}
              sleeperUsername={form.sleeperUsername.trim()}
            />
          ) : !provider ? (
            <ProviderPicker onPick={setProvider} />
          ) : provider === 'sleeper' ? (
            <SleeperForm form={form} update={update} />
          ) : (
            <EspnForm
              form={form}
              update={update}
              prefilled={handoff !== null && form.espnS2 === handoff.espnS2}
            />
          )}
        </div>

        {/* ── Submission error ── */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 mt-4 px-4 py-3 rounded-xl bg-red-950/60 border border-red-800 text-sm text-red-200"
          >
            <AlertCircle
              size={16}
              className="mt-0.5 flex-shrink-0 text-red-400"
            />
            <span>{error}</span>
          </div>
        )}

        {/* ── Navigation buttons ── */}
        <div className="flex items-center justify-between mt-6">
          {result ? (
            <>
              <button
                type="button"
                onClick={restart}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
              >
                <RotateCcw size={16} />
                Import another
              </button>
              <Link
                to="/profile"
                className="flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
              >
                My teams
                <ArrowRight size={16} />
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  provider ? restart() : navigate({ to: '/profile' })
                }
                disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                <ChevronLeft size={16} />
                {provider ? 'Back' : 'Cancel'}
              </button>

              {provider && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting || formError(provider, form) !== null}
                  className="flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Importing…
                    </>
                  ) : (
                    <>
                      <Download size={16} />
                      Import
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>

        {/* ── Escape hatch to the native flow ── */}
        {!result && !provider && (
          <p className="text-center text-sm text-gray-500 mt-6">
            Starting fresh instead?{' '}
            <Link
              to="/create-league"
              className="text-green-400 hover:text-green-300 font-medium"
            >
              Create a league here
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  )
}

// ── Step 1: pick a provider ───────────────────────────────────────────────────

function ProviderPicker({
  onPick,
}: {
  onPick: (provider: ImportProvider) => void
}) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="Where is your league?"
        description="Pick the platform you play on. You can import from both — one at a time."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PROVIDERS.map(({ id, label, scope, blurb, accent, ring }) => (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            className={`text-left p-4 rounded-xl border border-gray-600 bg-gray-900/60 transition-colors ${ring}`}
          >
            <p className={`font-bold ${accent}`}>{label}</p>
            <p className="text-xs font-medium text-gray-300 mt-0.5">{scope}</p>
            <p className="text-xs text-gray-500 mt-2 leading-relaxed">
              {blurb}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Step 2a: Sleeper ──────────────────────────────────────────────────────────

interface FormProps {
  form: ImportFormData
  update: <TField extends keyof ImportFormData>(
    field: TField,
    value: ImportFormData[TField],
  ) => void
}

function SleeperForm({ form, update }: FormProps) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="Your Sleeper account"
        description="Every league on the account for the current season is imported in one go."
      />

      <FormField label="Sleeper Username" required htmlFor="sleeperUsername">
        <input
          id="sleeperUsername"
          type="text"
          value={form.sleeperUsername}
          onChange={(e) => update('sleeperUsername', e.target.value)}
          placeholder="e.g. gridironguru"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={80}
          className={inputCls}
        />
        <p className="text-xs text-gray-500 mt-1.5">
          This is the username you log in with, not your display name — find it
          under Account in the Sleeper app.
        </p>
      </FormField>

      <HelpNote>
        Nothing is written to your Sleeper account — we only read it. The
        username is saved to your profile so you can re-run the import later to
        pick up changes.
      </HelpNote>
    </div>
  )
}

// ── Step 2b: ESPN ─────────────────────────────────────────────────────────────

function EspnForm({
  form,
  update,
  prefilled,
}: FormProps & { prefilled: boolean }) {
  return (
    <div className="space-y-5">
      <StepHeader
        title="Your ESPN league"
        description="Private ESPN leagues can only be read with your session cookies, so this one needs a little copy-paste."
      />

      {prefilled && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-green-950/40 border border-green-800/60 text-sm text-green-200">
          <CheckCircle2
            size={16}
            className="mt-0.5 flex-shrink-0 text-green-400"
          />
          <span>
            {form.espnLeagueId
              ? 'Filled in from ESPN. Check the league ID, then tap Import.'
              : 'Your ESPN cookies came across. Add the league ID, then tap Import.'}
          </span>
        </div>
      )}

      <FormField label="League ID" required htmlFor="espnLeagueId">
        <input
          id="espnLeagueId"
          type="text"
          inputMode="numeric"
          value={form.espnLeagueId}
          onChange={(e) =>
            update('espnLeagueId', e.target.value.replace(/[^0-9]/g, ''))
          }
          placeholder="e.g. 123456789"
          autoComplete="off"
          className={inputCls}
        />
        <p className="text-xs text-gray-500 mt-1.5">
          Open your league on fantasy.espn.com — it's the{' '}
          <code className="text-gray-400">leagueId</code> in the address bar.
        </p>
      </FormField>

      <FormField label="SWID Cookie" htmlFor="swid">
        <input
          id="swid"
          type="text"
          value={form.swid}
          onChange={(e) => update('swid', e.target.value)}
          placeholder="{XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX}"
          autoComplete="off"
          spellCheck={false}
          className={`${inputCls} font-mono text-xs`}
        />
        <p className="text-xs text-gray-500 mt-1.5">
          Curly braces optional. This is what tells us which team in the league
          is yours.
        </p>
      </FormField>

      <FormField label="espn_s2 Cookie" htmlFor="espnS2">
        <textarea
          id="espnS2"
          value={form.espnS2}
          onChange={(e) => update('espnS2', e.target.value)}
          placeholder="AEB... (a long string)"
          rows={3}
          autoComplete="off"
          spellCheck={false}
          className={`${inputCls} font-mono text-xs resize-none`}
        />
        <p className="text-xs text-gray-500 mt-1.5">
          Already imported an ESPN league? Leave both cookie fields blank to
          reuse the ones saved then.
        </p>
      </FormField>

      <PhoneHelp />

      <details className="rounded-xl border border-gray-600 bg-gray-900/60 overflow-hidden">
        <summary className="px-4 py-3 text-sm font-medium text-gray-200 cursor-pointer hover:text-white flex items-center gap-2">
          <Monitor size={15} className="text-blue-400" />
          On a computer? Find the cookies in developer tools
        </summary>
        <ol className="px-4 pb-4 pt-1 space-y-2 text-xs text-gray-400 list-decimal list-inside leading-relaxed">
          <li>
            Sign in at{' '}
            <a
              href="https://fantasy.espn.com"
              target="_blank"
              rel="noreferrer"
              className="text-green-400 hover:text-green-300 inline-flex items-center gap-0.5"
            >
              fantasy.espn.com
              <ExternalLink size={11} />
            </a>{' '}
            in your browser and open the league you want.
          </li>
          <li>
            Open developer tools (<kbd className="text-gray-300">F12</kbd>, or{' '}
            <kbd className="text-gray-300">⌥⌘I</kbd> on a Mac).
          </li>
          <li>
            Go to <span className="text-gray-300">Application</span> (Chrome) or{' '}
            <span className="text-gray-300">Storage</span> (Firefox) → Cookies →{' '}
            <code className="text-gray-300">espn.com</code>.
          </li>
          <li>
            Copy the values of <code className="text-gray-300">SWID</code> and{' '}
            <code className="text-gray-300">espn_s2</code> into the fields
            above.
          </li>
        </ol>
      </details>

      <HelpNote>
        These cookies are stored on your account so later imports don't need
        them again. They're only ever used to read ESPN as you — never to make
        changes there. Signing out of ESPN everywhere invalidates them.
      </HelpNote>
    </div>
  )
}

// ── Step 2b: ESPN from a phone ────────────────────────────────────────────────
// Phones have no developer tools, so a Shortcut or bookmarklet reads the cookies
// on ESPN and sends them back here (see lib/espnHandoff). The Shortcut is
// shared from iCloud, so it only shows once its link is configured.

const SHORTCUT_URL: string = import.meta.env.VITE_ESPN_SHORTCUT_URL ?? ''

// iPadOS reports itself as a Mac, so touch support tells the two apart.
function isAppleTouchDevice() {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  )
}

function PhoneHelp() {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')
  const bookmarklet = buildBookmarklet(window.location.origin)

  async function copyBookmarklet() {
    try {
      await navigator.clipboard.writeText(bookmarklet)
      setCopy('copied')
    } catch {
      // No clipboard access (e.g. plain http): show the code to copy by hand.
      setCopy('failed')
    }
  }

  return (
    <details
      open={isAppleTouchDevice()}
      className="rounded-xl border border-gray-600 bg-gray-900/60 overflow-hidden"
    >
      <summary className="px-4 py-3 text-sm font-medium text-gray-200 cursor-pointer hover:text-white flex items-center gap-2">
        <Smartphone size={15} className="text-blue-400" />
        On an iPhone or iPad?
      </summary>
      <div className="px-4 pb-4 pt-1 space-y-4 text-xs text-gray-400 leading-relaxed">
        <p>
          Skip the copy-paste: run a shortcut or bookmark on ESPN in Safari and
          you'll land back here with everything filled in. You only set it up
          once.
        </p>

        {SHORTCUT_URL && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-200">
              Shortcut (easiest)
            </p>
            <a
              href={SHORTCUT_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
            >
              Get the Shortcut
              <ExternalLink size={11} />
            </a>
            <ol className="space-y-1.5 list-decimal list-inside">
              <li>
                In the Shortcuts app, tap{' '}
                <span className="text-gray-300">Add Shortcut</span>.
              </li>
              <li>
                In Settings → Apps → Shortcuts → Advanced, turn on{' '}
                <span className="text-gray-300">Allow Running Scripts</span>.
              </li>
              <li>
                In Safari, sign in at fantasy.espn.com and open your league.
              </li>
              <li>
                Tap ••• → Share →{' '}
                <span className="text-gray-300">StartOrBench ESPN</span>. The
                first time, iOS asks to let it run on fantasy.espn.com — tap{' '}
                <span className="text-gray-300">Always Allow</span>.
              </li>
            </ol>
            <p className="text-gray-500">
              No Shortcuts app? It's a free reinstall from the App Store, or use
              a bookmark instead.
            </p>
          </div>
        )}

        <details open={!SHORTCUT_URL} className="space-y-2">
          <summary className="text-sm font-medium text-gray-200 cursor-pointer hover:text-white">
            {SHORTCUT_URL
              ? 'No Shortcuts app, or on Android? Use a bookmark instead'
              : 'Use a bookmark'}
          </summary>
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={copyBookmarklet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              {copy === 'copied' ? (
                <CheckCircle2 size={13} className="text-green-400" />
              ) : (
                <Copy size={13} />
              )}
              {copy === 'copied' ? 'Copied' : 'Copy bookmarklet code'}
            </button>
            {copy === 'failed' && (
              <textarea
                readOnly
                value={bookmarklet}
                rows={4}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Bookmarklet code"
                className={`${inputCls} font-mono text-xs resize-none`}
              />
            )}
            <ol className="space-y-1.5 list-decimal list-inside">
              <li>Copy the code above.</li>
              <li>
                Bookmark any page (••• → Share → Add Bookmark), name it{' '}
                <span className="text-gray-300">StartOrBench ESPN</span> and
                save it to Favorites.
              </li>
              <li>
                Open Bookmarks → Favorites → Edit, tap the bookmark, and replace
                its address with the code.
              </li>
              <li>
                Sign in at fantasy.espn.com and open your league. Tap the
                address bar, type{' '}
                <span className="text-gray-300">StartOrBench</span>, and tap the
                bookmark.
              </li>
            </ol>
          </div>
        </details>

        <p className="text-gray-500">
          Either one reads only the two ESPN cookies and brings them straight to
          this page. Nothing changes on your ESPN account.
        </p>
      </div>
    </details>
  )
}

// ── Step 3: result ────────────────────────────────────────────────────────────

interface SummaryProps {
  provider: ImportProvider
  providerLabel: string
  result: ImportResult
  userId: string
  sleeperUsername: string
}

/**
 * `POST /import` answers with counts only, so the leagues themselves are read
 * back the same way the profile page does it — the import claims the team owned
 * by the linked account, which is what puts these in the user's team list.
 */
function ImportSummary({
  provider,
  providerLabel,
  result,
  userId,
  sleeperUsername,
}: SummaryProps) {
  const { leaguesImported, leaguesSkipped } = result
  const [leagues, setLeagues] = useState<Array<FantasyLeague>>([])
  const [loading, setLoading] = useState(leaguesImported > 0)

  useEffect(() => {
    if (leaguesImported === 0) return
    let cancelled = false

    async function load() {
      const teams = await getFantasyTeamsByUser(userId)
      const leagueIds = [...new Set(teams.map((team) => team.leagueId))]
      const fetched = await Promise.all(
        leagueIds.map((id) => getFantasyLeagueById(id)),
      )
      if (cancelled) return
      setLeagues(
        fetched.filter(
          (league): league is FantasyLeague =>
            league !== null && league.provider?.toLowerCase() === provider,
        ),
      )
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [leaguesImported, provider, userId])

  // Nothing fetched at all: for Sleeper this is almost always a username that
  // exists but has no leagues this season, which the server can't tell apart
  // from a successful empty import.
  if (leaguesImported === 0 && leaguesSkipped === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle
            size={20}
            className="mt-0.5 flex-shrink-0 text-amber-400"
          />
          <div>
            <h2 className="font-bold text-white">No leagues to import</h2>
            <p className="text-sm text-gray-400 mt-1">
              {provider === 'sleeper'
                ? `We reached ${sleeperUsername || 'that Sleeper account'} but it has no leagues for the current season. Check the username, or try again once your league is set up.`
                : `${providerLabel} returned no league data. Double-check the league id and try again.`}
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Leagues were fetched but none could be written — a server-side problem the
  // user can't fix by retyping anything, so say so plainly.
  if (leaguesImported === 0) {
    return (
      <div className="flex items-start gap-3">
        <AlertCircle size={20} className="mt-0.5 flex-shrink-0 text-red-400" />
        <div>
          <h2 className="font-bold text-white">Import failed</h2>
          <p className="text-sm text-gray-400 mt-1">
            {leaguesSkipped === 1
              ? 'The league was'
              : `All ${leaguesSkipped} leagues were`}{' '}
            found on {providerLabel} but could not be saved. Nothing was changed
            — please try again in a few minutes.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <CheckCircle2
          size={20}
          className="mt-0.5 flex-shrink-0 text-green-400"
        />
        <div>
          <h2 className="font-bold text-white">
            {leaguesImported === 1
              ? 'League imported'
              : `${leaguesImported} leagues imported`}
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Your {providerLabel} account is linked. Teams, standings and rosters
            came across — run the import again any time to pull the latest.
          </p>
        </div>
      </div>

      {leaguesSkipped > 0 && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-sm text-amber-200">
          <AlertCircle
            size={16}
            className="mt-0.5 flex-shrink-0 text-amber-400"
          />
          <span>
            {leaguesSkipped} other {leaguesSkipped === 1 ? 'league' : 'leagues'}{' '}
            could not be saved. Running the import again will retry{' '}
            {leaguesSkipped === 1 ? 'it' : 'them'}.
          </span>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
          Your {providerLabel} leagues
          {loading && (
            <Loader2 size={12} className="animate-spin text-gray-500" />
          )}
        </p>
        {leagues.map((league) => (
          <Link
            key={league.leagueId}
            to="/leagues/$leagueId"
            params={{ leagueId: String(league.leagueId) }}
            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-600 bg-gray-900/60 hover:border-green-500/60 transition-colors group"
          >
            <div className="min-w-0">
              <p className="font-medium text-white truncate flex items-center gap-2">
                <Trophy size={14} className="text-green-400 flex-shrink-0" />
                {league.leagueName}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {league.season} · {league.numTeams} teams
              </p>
            </div>
            <ArrowRight
              size={16}
              className="flex-shrink-0 text-gray-500 group-hover:text-green-400 transition-colors"
            />
          </Link>
        ))}
        {!loading && leagues.length === 0 && (
          <p className="text-sm text-gray-500">
            The leagues were saved, but we couldn't load them just now. They'll
            be on your profile.
          </p>
        )}
      </div>
    </div>
  )
}

// ── Small shared pieces ───────────────────────────────────────────────────────

const inputCls =
  'w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white placeholder-gray-500 text-sm focus:outline-none focus:border-green-500 transition-colors'

function StepHeader({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div>
      <h2 className="font-bold text-white">{title}</h2>
      <p className="text-sm text-gray-400 mt-1">{description}</p>
    </div>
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
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-gray-300 mb-1.5"
      >
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}

function HelpNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-blue-950/40 border border-blue-900/60 text-xs text-blue-200 leading-relaxed">
      <Info size={15} className="mt-0.5 flex-shrink-0 text-blue-400" />
      <span>{children}</span>
    </div>
  )
}
