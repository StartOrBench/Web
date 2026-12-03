import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AlertCircle, ArrowLeft, LogIn } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { needsProfileSetup } from '@/lib/auth'
import GoogleSignInButton from '@/components/GoogleSignInButton'

interface LoginSearch {
  /** Path to return to once signed in — set by pages that require a session. */
  redirect?: string
}

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    // Only same-origin paths, so a crafted `?redirect=https://…` link can't
    // bounce a freshly signed-in user off to another site.
    redirect:
      typeof search.redirect === 'string' && search.redirect.startsWith('/') &&
      !search.redirect.startsWith('//')
        ? search.redirect
        : undefined,
  }),
  component: LoginPage,
})

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

function LoginPage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const { user, isAuthenticated } = useAuth()
  const [error, setError] = useState<string | null>(null)

  // Nothing to do here if a session already exists — including right after a
  // successful sign-in, which is what sends the user on to `redirect`. A
  // first-time Google user goes to setup first, carrying `redirect` along so
  // they still land where they were headed.
  useEffect(() => {
    if (!isAuthenticated) return
    if (needsProfileSetup(user)) {
      navigate({ to: '/welcome', search: { redirect: redirect ?? '/' }, replace: true })
      return
    }
    navigate({ to: redirect ?? '/' })
  }, [isAuthenticated, user, redirect, navigate])

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition-colors mb-6"
        >
          <ArrowLeft size={14} />
          Back to home
        </Link>
        {/* Logo / Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-500/10 border border-green-500/20 mb-4">
            <LogIn size={28} className="text-green-400" />
          </div>
          <h1 className="text-2xl font-black text-white">Start or Bench</h1>
          <p className="text-sm text-gray-400 mt-1">Continue with your Google account</p>
        </div>

        {/* Card */}
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-xl">
          {error && (
            <div className="flex items-start gap-2 p-3 mb-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {GOOGLE_CLIENT_ID ? (
            <div className="flex justify-center">
              {/* Navigation is handled by the effect above, which sees the
                  fresh user and can route first-timers to setup. */}
              <GoogleSignInButton onError={setError} />
            </div>
          ) : (
            // Without a client id the Google button renders as a dead control
            // with no explanation, so say what's actually wrong instead.
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-300 text-sm">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>
                Sign-in isn't configured: set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code>{' '}
                in <code className="font-mono">.env.local</code> and restart the dev server.
              </span>
            </div>
          )}
        </div>

        <p className="text-center text-sm text-gray-500 mt-4">
          Signing in with Google creates your Start or Bench account automatically.
        </p>

        <Link
          to="/about"
          className="block text-center text-sm text-gray-500 hover:text-gray-300 transition-colors mt-6"
        >
          What is Start or Bench?
        </Link>
      </div>
    </div>
  )
}
