import { GoogleLogin } from '@react-oauth/google'
import { useState } from 'react'
import { loginWithGoogle } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'

interface GoogleSignInButtonProps {
  /** Called with a user-facing message when sign-in fails. */
  onError?: (message: string) => void
  /** Called once the session is established, so the page can navigate. */
  onSuccess?: () => void
}

/**
 * "Sign in with Google" button — the app's only sign-in path. Runs the Google
 * Identity Services flow, exchanges the resulting ID token for the app JWT via
 * the backend, then establishes the session and hands control back to the page.
 * Requires being rendered inside <GoogleOAuthProvider>.
 */
export default function GoogleSignInButton({ onError, onSuccess }: GoogleSignInButtonProps) {
  const { login } = useAuth()
  const [exchanging, setExchanging] = useState(false)

  if (exchanging) {
    return (
      <div className="flex items-center gap-2 h-10 text-sm text-gray-400">
        <span className="w-4 h-4 border-2 border-gray-600 border-t-gray-300 rounded-full animate-spin" />
        Signing you in…
      </div>
    )
  }

  return (
    <GoogleLogin
      theme="filled_black"
      shape="pill"
      text="continue_with"
      width="320"
      onSuccess={async (credentialResponse) => {
        const idToken = credentialResponse.credential
        if (!idToken) {
          onError?.('Google did not return a sign-in token. Please try again.')
          return
        }

        setExchanging(true)
        const result = await loginWithGoogle(idToken)
        setExchanging(false)

        if (!result.ok) {
          onError?.(result.error)
          return
        }

        login(result.token, result.user)
        onSuccess?.()
      }}
      onError={() => onError?.('Google sign-in failed. Please try again.')}
    />
  )
}
