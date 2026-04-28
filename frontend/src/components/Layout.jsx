import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const navLinks = (role) => {
  const links = [{ to: '/dashboard', label: '🏠 Dashboard' }]

  if (role === 'admin' || role === 'board_director') {
    links.push({ to: '/events', label: '📅 Events' })
  }
  if (role === 'admin') {
    links.push({ to: '/admin/approvals', label: '✅ Approvals' })
    links.push({ to: '/admin/users', label: '👥 Users' })
    links.push({ to: '/admin/events/create', label: '➕ Create Event' })
  }
  if (role === 'board_director') {
    links.push({ to: '/admin/users', label: '👥 Users' })
  }
  if (role === 'admin' || role === 'board_director') {
    links.push({ to: '/analytics', label: '📊 Analytics' })
  }
  if (role === 'member' || role === 'volunteer') {
    links.push({ to: '/events', label: '📅 Events' })
  }
  if (role === 'program_officer') {
    links.push({ to: '/events', label: '📅 My Events' })
  }
  return links
}

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const links = navLinks(user?.role)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const Sidebar = () => (
    <nav className="flex flex-col gap-1 p-4">
      {links.map((l) => (
        <Link
          key={l.to}
          to={l.to}
          onClick={() => setSidebarOpen(false)}
          className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            location.pathname === l.to
              ? 'bg-indigo-600 text-white'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-md hover:bg-gray-100"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link to="/dashboard" className="flex items-center gap-2 font-bold text-indigo-600 text-lg">
              <img src="/icons/icon.svg" alt="" className="w-7 h-7" />
              MeetBuddy
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-gray-900 leading-none">{user?.name}</p>
              <p className="text-xs text-gray-400 capitalize">{user?.role?.replace('_', ' ')}</p>
            </div>
            <button
              onClick={handleLogout}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 max-w-7xl w-full mx-auto">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-56 shrink-0 border-r border-gray-200 bg-white">
          <Sidebar />
        </aside>

        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-20" onClick={() => setSidebarOpen(false)}>
            <div className="absolute inset-0 bg-black/40" />
            <aside
              className="absolute top-14 left-0 w-64 bg-white h-full shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <Sidebar />
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  )
}
