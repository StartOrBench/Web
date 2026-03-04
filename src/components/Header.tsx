import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import {
  LayoutDashboard,
  Users,
  ShieldHalf,
  Newspaper,
  Menu,
  X,
  Trophy,
} from 'lucide-react'

const navLinks = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/players', label: 'Players', icon: Users },
  { to: '/my-team', label: 'My Team', icon: ShieldHalf },
  { to: '/news', label: 'News', icon: Newspaper },
]

export default function Header() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <header className="sticky top-0 z-40 flex items-center h-16 px-4 bg-gray-900 border-b border-gray-700 shadow-lg">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors text-gray-300 hover:text-white"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>

        <Link to="/" className="flex items-center gap-2 ml-3" onClick={() => setIsOpen(false)}>
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-emerald-600 shadow">
            <Trophy size={16} className="text-white" />
          </div>
          <span className="text-white font-bold text-lg tracking-tight hidden sm:block">
            Start<span className="text-green-400">or</span>Bench
          </span>
        </Link>

        {/* Inline nav for larger screens */}
        <nav className="hidden md:flex items-center gap-1 ml-8">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
              activeProps={{ className: 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700 transition-colors' }}
              activeOptions={{ exact: to === '/' }}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-300">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-xs">
              YOU
            </div>
            <span className="hidden sm:block">Touchdown Titans</span>
          </div>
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
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-emerald-600">
              <Trophy size={16} className="text-white" />
            </div>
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
          {navLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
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
        </nav>

        <div className="p-4 border-t border-gray-700">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-800">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-xs">
              YOU
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Touchdown Titans</p>
              <p className="text-xs text-gray-400">Week 15 · 10-3</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
