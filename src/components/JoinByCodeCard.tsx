import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { AlertCircle, KeyRound, Loader2, LogIn } from 'lucide-react'
import { joinLeagueByCode } from '@/lib/api'

/** Lets the signed-in user enter a commissioner's shareable code and join instantly. */
export default function JoinByCodeCard() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [teamName, setTeamName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit = code.trim().length > 0 && teamName.trim().length > 0

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!canSubmit) return

    setSubmitting(true)
    setError(null)
    const result = await joinLeagueByCode(code.trim(), teamName.trim())
    setSubmitting(false)

    if (result.ok) {
      navigate({
        to: '/leagues/$leagueId',
        params: { leagueId: String(result.team.leagueId) },
      })
    } else {
      setError(result.error)
    }
  }

  return (
    <section className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-lg">
      <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
        <KeyRound size={17} className="text-green-400" />
        Have an invite code?
      </h2>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="join-code"
            className="block text-sm text-gray-400 mb-1.5"
          >
            Invite code
          </label>
          <input
            id="join-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ABCD2345"
            className="w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white text-sm font-mono tracking-widest uppercase placeholder:tracking-widest focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors"
          />
        </div>
        <div>
          <label
            htmlFor="join-team-name"
            className="block text-sm text-gray-400 mb-1.5"
          >
            Your team name
          </label>
          <input
            id="join-team-name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="The Gridiron Gurus"
            className="w-full px-3 py-2 bg-gray-900 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors"
          />
        </div>
        <button
          type="submit"
          disabled={!canSubmit || submitting}
          className="flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Joining…
            </>
          ) : (
            <>
              <LogIn size={15} />
              Join League
            </>
          )}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-sm text-amber-300 mt-3"
        >
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
          {error}
        </p>
      )}
    </section>
  )
}
