import { Outlet, createRootRoute, useRouterState } from '@tanstack/react-router'

import Header from '../components/Header'

function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (
    <>
      {pathname !== '/login' && pathname !== '/register' && <Header />}
      <Outlet />
    </>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
})
