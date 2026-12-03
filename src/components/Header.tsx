import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  Download,
  HelpCircle,
  Info,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Newspaper,
  Plus,
  ShieldHalf,
  Users,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { displayName } from '@/lib/auth'
import { subscribeToMobileNavOpenRequest } from '@/lib/mobileNav'
import { useTour } from '@/context/TourContext'
import TeamSwitcher from '@/components/TeamSwitcher'

interface NavLink {
  to: string
  label: string
  icon: LucideIcon
  /**
   * Kept in the list but not rendered. Parking a feature this way leaves its
   * entry (and its icon import) in place, so bringing it back is deleting one
   * property rather than reconstructing the link.
   */
  parked?: boolean
}

const navLinks: Array<NavLink> = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/players', label: 'Players', icon: Users },
  { to: '/my-team', label: 'My Team', icon: ShieldHalf },
  { to: '/trades', label: 'Trades', icon: ArrowLeftRight },
  // Links to the public project pages (About links onward to Team and Tutorial).
  { to: '/about', label: 'About', icon: Info },
  // News is out of scope for now. The page at /news and its dummy data are
  // untouched — it just isn't linked from anywhere.
  { to: '/news', label: 'News', icon: Newspaper, parked: true },
]

// Tour step targets (see TUTORIAL_DESIGN.md) for nav links that appear twice
// — once in the inline desktop nav, once in the mobile drawer. Keyed by `to`
// so both copies carry the same data-tour id and a step works at any width.
const NAV_TOUR_IDS: Record<string, string> = {
  '/players': 'nav-players',
  '/trades': 'nav-trades',
}

const visibleNavLinks = navLinks.filter((link) => !link.parked)

export default function Header() {
  const [isOpen, setIsOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { start: startTour } = useTour()

  // A tour step whose only reachable target lives in the drawer (e.g. the
  // header's TeamSwitcher) needs it open first, since on mobile it's always
  // in the DOM but translated off-screen until the user opens it themselves.
  useEffect(() => subscribeToMobileNavOpenRequest(() => setIsOpen(true)), [])

  // Falls back to the email until a username is chosen — see `displayName`.
  const name = displayName(user)

  function handleLogout() {
    logout()
    navigate({ to: '/login' })
  }

  return (
    <>
      <header className="sticky top-0 z-40 flex items-center h-16 px-4 bg-gray-900 border-b border-gray-700 shadow-lg">
        {/* The drawer it opens is `md:hidden`, so the trigger hides with it. */}
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors text-gray-300 hover:text-white md:hidden"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>

        <Link
          to="/"
          data-tour="app-logo"
          className="flex items-center gap-2 ml-3 md:ml-0"
          onClick={() => setIsOpen(false)}
        >
          <img
            src="/brand/logo.png"
            alt="Start or Bench"
            className="w-8 h-8 rounded-lg shadow object-cover"
          />
          <span className="text-white font-bold text-lg tracking-tight hidden sm:block">
            Start<span className="text-green-400">or</span>Bench
          </span>
        </Link>

        {/* Inline nav for larger screens */}
        <nav className="hidden md:flex items-center gap-1 ml-8">
          {visibleNavLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              data-tour={NAV_TOUR_IDS[to]}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
              activeProps={{
                className:
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700 transition-colors',
              }}
              activeOptions={{ exact: to === '/' }}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <>
              <TeamSwitcher />
              <Link
                to="/import-league"
                title="Import a league from Sleeper or ESPN"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              >
                <Download size={15} />
                <span className="hidden lg:block">Import</span>
              </Link>
              <Link
                to="/join-league"
                title="Join a league with an invite code or pending invite"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              >
                <KeyRound size={15} />
                <span className="hidden lg:block">Join</span>
              </Link>
              <Link
                to="/create-league"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-green-400 hover:text-white bg-green-600/20 hover:bg-green-600 border border-green-600/40 rounded-lg transition-colors"
              >
                <Plus size={15} />
                <span className="hidden sm:block">New League</span>
              </Link>
              <Link
                to="/profile"
                className="flex items-center gap-2 text-sm text-gray-300 hover:text-white transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-xs uppercase">
                  {name.slice(0, 2)}
                </div>
                <span className="hidden sm:block max-w-[14rem] truncate">
                  {name}
                </span>
              </Link>
              <button
                onClick={() => startTour()}
                title="Replay tutorial"
                aria-label="Replay tutorial"
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors text-gray-300 hover:text-white"
              >
                <HelpCircle size={16} />
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
              >
                <LogOut size={15} />
                <span className="hidden sm:block">Logout</span>
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
            >
              <LogIn size={15} />
              <span className="hidden sm:block">Login</span>
            </Link>
          )}
        </div>
      </header>

      {/* Mobile sidebar overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-72 bg-gray-900 border-r border-gray-700 text-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col md:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <img
              src="/brand/logo.png"
              alt="Start or Bench"
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span className="font-bold text-lg">
              Start<span className="text-green-400">or</span>Bench
            </span>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto space-y-1">
          {visibleNavLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              data-tour={NAV_TOUR_IDS[to]}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              activeProps={{
                className:
                  'flex items-center gap-3 p-3 rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors',
              }}
              activeOptions={{ exact: to === '/' }}
            >
              <Icon size={20} />
              <span className="font-medium">{label}</span>
            </Link>
          ))}
          <Link
            to="/create-league"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-green-400 hover:text-white bg-green-600/10 hover:bg-green-600 border border-green-600/30 transition-colors"
            activeProps={{
              className:
                'flex items-center gap-3 p-3 rounded-lg text-white bg-green-600 transition-colors',
            }}
          >
            <Plus size={20} />
            <span className="font-medium">New League</span>
          </Link>
          <Link
            to="/import-league"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
            activeProps={{
              className:
                'flex items-center gap-3 p-3 rounded-lg text-white bg-gray-700 transition-colors',
            }}
          >
            <Download size={20} />
            <span className="font-medium">Import League</span>
          </Link>
          <Link
            to="/join-league"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
            activeProps={{
              className:
                'flex items-center gap-3 p-3 rounded-lg text-white bg-gray-700 transition-colors',
            }}
          >
            <KeyRound size={20} />
            <span className="font-medium">Join League</span>
          </Link>
        </nav>

        <div className="p-4 border-t border-gray-700 space-y-2">
          {user && <TeamSwitcher className="w-full" />}
          {user && (
            <button
              onClick={() => {
                startTour()
                setIsOpen(false)
              }}
              className="flex items-center gap-3 w-full p-3 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <HelpCircle size={18} />
              <span className="text-sm font-medium">Replay Tutorial</span>
            </button>
          )}
          {user ? (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-800">
              <Link
                to="/profile"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-xs uppercase flex-shrink-0">
                  {name.slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {name}
                  </p>
                  {name !== user.email.trim() && (
                    <p className="text-xs text-gray-400 truncate">
                      {user.email}
                    </p>
                  )}
                </div>
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors text-gray-400 hover:text-white flex-shrink-0"
                aria-label="Logout"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg bg-gray-800 text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
            >
              <LogIn size={18} />
              <span className="text-sm font-medium">Login</span>
            </Link>
          )}
        </div>
      </aside>
    </>
  )
}
