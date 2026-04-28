import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { getAnalyticsOverview, getEvents } from '../services/api'
import StatCard from '../components/StatCard'
import EventCard from '../components/EventCard'

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const isAdminOrBD = user?.role === 'admin' || user?.role === 'board_director'
  const isPO = user?.role === 'program_officer'

  useEffect(() => {
    setLoading(true)
    const fetchData = async () => {
      try {
        if (isAdminOrBD) {
          const { data } = await getAnalyticsOverview()
          setStats(data)
        } else {
          const { data } = await getEvents()
          const list = Array.isArray(data) ? data : data.events ?? []
          if (isPO) {
            setEvents(list.filter((e) => e.assigned_officers?.some((o) => o.id === user.id)))
          } else {
            const now = new Date()
            setEvents(list.filter((e) => new Date(e.date) >= now).slice(0, 6))
          }
        }
      } catch {
        setError('Failed to load dashboard data.')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [isAdminOrBD, isPO, user?.id])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-gray-500 text-sm mt-1 capitalize">
          {user?.role?.replace('_', ' ')} Dashboard
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {isAdminOrBD && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Members"
            value={stats.approved_members ?? stats.total_users}
            icon="👥"
            colorClass="bg-indigo-100 text-indigo-600"
          />
          <StatCard
            title="Events This Month"
            value={stats.events_this_month}
            icon="📅"
            colorClass="bg-blue-100 text-blue-600"
          />
          <StatCard
            title="Pending Approvals"
            value={stats.pending_users}
            icon="⏳"
            colorClass="bg-yellow-100 text-yellow-600"
          />
          <StatCard
            title="Total Events"
            value={stats.total_events}
            icon="🎯"
            colorClass="bg-green-100 text-green-600"
          />
        </div>
      )}

      {!isAdminOrBD && (
        <div>
          <h2 className="text-lg font-semibold text-gray-800 mb-4">
            {isPO ? 'My Assigned Events' : 'Upcoming Events'}
          </h2>
          {events.length === 0 ? (
            <div className="card text-center py-12 text-gray-400">
              <p className="text-4xl mb-2">📭</p>
              <p>No events to show.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {events.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
