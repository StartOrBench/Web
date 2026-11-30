import { Outlet, createRootRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'

import Header from '../components/Header'
import LiveTickerBanner from '../components/LiveTickerBanner'
import TourOverlay from '../components/TourOverlay'
import { useAuth } from '@/context/AuthContext'
import { TourProvider, useTour } from '@/context/TourContext'
import { isProfileSetupDismissed, needsProfileSetup } from '@/lib/auth'

// Pages that own the whole viewport and run before the user is fully set up.
const CHROMELESS_ROUTES = ['/login', '/welcome']

/**
 * Starts the tour once per browser, right after a first-time user clears
 * `/welcome` setup — reuses the same `needsProfileSetup` gate as the
 * redirect below so the two flows never race. No extra "already fired"
 * guard needed: `start()` flips `active` true on the next render, and
 * `hasCompleted` (set by finishing or skipping) is permanent, so neither
 * condition lets this fire a second time for the same browser.
 */
function TourAutoStart() {
  const { user, isAuthenticated } = useAuth()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { start, active, hasCompleted } = useTour()

  useEffect(() => {
    if (active || hasCompleted) return
    if (!isAuthenticated || CHROMELESS_ROUTES.includes(pathname)) return
    if (needsProfileSetup(user)) return
    start()
  }, [active, hasCompleted, isAuthenticated, user, pathname, start])

  return null
}

function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuth()

  // A Google sign-in creates the account with a placeholder username, so a
  // first-time user can reach any route before they've chosen one. Guarding
  // here rather than per-route means a new page can't forget to opt in.
  useEffect(() => {
    if (!isAuthenticated || CHROMELESS_ROUTES.includes(pathname)) return
    if (!needsProfileSetup(user) || isProfileSetupDismissed()) return
    navigate({ to: '/welcome', search: { redirect: pathname }, replace: true })
  }, [isAuthenticated, user, pathname, navigate])

  return (
    <TourProvider>
      {!CHROMELESS_ROUTES.includes(pathname) && (
        <>
          <Header />
          <LiveTickerBanner />
        </>
      )}
      <Outlet />
      <TourOverlay />
      <TourAutoStart />
    </TourProvider>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
})
