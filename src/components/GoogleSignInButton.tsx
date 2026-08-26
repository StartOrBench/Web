import { GoogleLogin } from '@react-oauth/google'
import { useNavigate } from '@tanstack/react-router'
import { loginWithGoogle } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'

interface GoogleSignInButtonProps {
  /** Called with a user-facing message when sign-in fails. */
  onError?: (message: string) => void
}

/**
 * "Sign in with Google" button. Runs the Google Identity Services flow, exchanges
 * the resulting ID token for the app JWT via the backend, then establishes the
 * session and navigates home. Requires being rendered inside <GoogleOAuthProvider>.
 */
export default function GoogleSignInButton({ onError }: GoogleSignInButtonProps) {
  const navigate = useNavigate()
  const { login } = useAuth()

  return (
    <GoogleLogin
      theme="filled_black"
      shape="pill"
      text="continue_with"
      width="320"
      onSuccess={async (credentialResponse) => {
        const idToken = credentialResponse.credential
        if (!idToken) {
          onError?.('Google sign-in failed. Please try again.')
          return
        }
        const result = await loginWithGoogle(idToken)
        if (!result) {
          onError?.('Google sign-in failed. Please try again.')
          return
        }
        login(result.token, result.user)
        navigate({ to: '/' })
      }}
      onError={() => onError?.('Google sign-in failed. Please try again.')}
    />
  )
}
