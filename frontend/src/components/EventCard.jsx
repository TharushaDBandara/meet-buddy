import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { rsvpEvent } from '../services/api'
import { useState } from 'react'

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

function formatTime(timeStr) {
  if (!timeStr) return ''
  const [h, m] = timeStr.split(':')
  const d = new Date()
  d.setHours(+h, +m)
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export default function EventCard({ event, onRsvpChange }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const isMemberOrVolunteer = user?.role === 'member' || user?.role === 'volunteer'

  const handleRsvp = async (e, status) => {
    e.stopPropagation()
    setLoading(true)
    try {
      await rsvpEvent(event.id, status)
      onRsvpChange?.()
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const capacityColor =
    event.max_capacity && event.going_count >= event.max_capacity
      ? 'text-red-600'
      : 'text-green-600'

  return (
    <div
      className="card hover:shadow-md transition-shadow cursor-pointer flex flex-col gap-3"
      onClick={() => navigate(`/events/${event.id}`)}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-gray-900 text-base leading-tight">{event.title}</h3>
        <span className="badge bg-indigo-100 text-indigo-700 whitespace-nowrap text-xs">
          {event.target_audience}
        </span>
      </div>

      <div className="space-y-1 text-sm text-gray-500">
        <p>📅 {formatDate(event.date)}</p>
        {event.time && <p>🕐 {formatTime(event.time)}</p>}
        {event.location && <p>📍 {event.location}</p>}
        <p className={`font-medium ${capacityColor}`}>
          👥 {event.going_count ?? 0}
          {event.max_capacity ? `/${event.max_capacity}` : ''} going
        </p>
      </div>

      {isMemberOrVolunteer && (
        <div className="flex gap-2 mt-auto pt-2 border-t border-gray-100">
          <button
            className="btn-success text-xs py-1.5 flex-1"
            onClick={(e) => handleRsvp(e, 'going')}
            disabled={loading}
          >
            ✓ Going
          </button>
          <button
            className="btn-secondary text-xs py-1.5 flex-1"
            onClick={(e) => handleRsvp(e, 'not_going')}
            disabled={loading}
          >
            ✗ Not Going
          </button>
        </div>
      )}
    </div>
  )
}
