import { useEffect, useState } from 'react'
import { getAnalyticsOverview } from '../services/api'
import StatCard from '../components/StatCard'

export default function Analytics() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getAnalyticsOverview()
      .then(({ data }) => setStats(data))
      .catch(() => setError('Failed to load analytics.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Analytics Overview</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <StatCard
            title="Total Users"
            value={stats.total_users}
            icon="👤"
            colorClass="bg-indigo-100 text-indigo-600"
          />
          <StatCard
            title="Approved Members"
            value={stats.approved_members}
            icon="✅"
            colorClass="bg-green-100 text-green-600"
          />
          <StatCard
            title="Pending Users"
            value={stats.pending_users}
            icon="⏳"
            colorClass="bg-yellow-100 text-yellow-600"
          />
          <StatCard
            title="Total Events"
            value={stats.total_events}
            icon="📅"
            colorClass="bg-blue-100 text-blue-600"
          />
          <StatCard
            title="Events This Month"
            value={stats.events_this_month}
            icon="🗓️"
            colorClass="bg-purple-100 text-purple-600"
          />
          {stats.attendance_rate !== undefined && (
            <StatCard
              title="Attendance Rate"
              value={`${stats.attendance_rate}%`}
              icon="📊"
              colorClass="bg-pink-100 text-pink-600"
            />
          )}
        </div>
      )}
    </div>
  )
}
