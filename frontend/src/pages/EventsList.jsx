import { useEffect, useState } from 'react'
import { getEvents } from '../services/api'
import EventCard from '../components/EventCard'

const AUDIENCE_OPTIONS = ['all', 'members', 'volunteers']

export default function EventsList() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    setLoading(true)
    getEvents()
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : data.events ?? []
        setEvents(list)
      })
      .catch(() => setError('Failed to load events.'))
      .finally(() => setLoading(false))
  }, [refresh])

  const filtered = filter ? events.filter((e) => e.target_audience === filter) : events

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Events</h1>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-500 whitespace-nowrap">Filter by audience:</label>
          <select
            className="input-field w-auto"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All</option>
            {AUDIENCE_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {a.charAt(0).toUpperCase() + a.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12 text-gray-400">
          <p className="text-4xl mb-2">📭</p>
          <p>No events found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ev) => (
            <EventCard key={ev.id} event={ev} onRsvpChange={() => setRefresh((r) => r + 1)} />
          ))}
        </div>
      )}
    </div>
  )
}
