import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { getEvent, getRsvp, rsvpEvent } from '../services/api'
import { useAuth } from '../contexts/AuthContext'

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })
}

function formatTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':')
  const d = new Date()
  d.setHours(+h, +m)
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export default function EventDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [rsvp, setRsvp] = useState(null)
  const [loading, setLoading] = useState(true)
  const [rsvpLoading, setRsvpLoading] = useState(false)
  const [error, setError] = useState('')

  const isMemberOrVolunteer = user?.role === 'member' || user?.role === 'volunteer'
  const isAdmin = user?.role === 'admin'
  const isPO = user?.role === 'program_officer'

  useEffect(() => {
    const fetch = async () => {
      setLoading(true)
      try {
        const [evRes, rsvpRes] = await Promise.allSettled([
          getEvent(id),
          isMemberOrVolunteer ? getRsvp(id) : Promise.resolve(null),
        ])
        if (evRes.status === 'fulfilled') setEvent(evRes.value.data)
        if (rsvpRes.status === 'fulfilled' && rsvpRes.value) setRsvp(rsvpRes.value.data)
      } catch {
        setError('Failed to load event.')
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [id, isMemberOrVolunteer])

  const handleRsvp = async (status) => {
    setRsvpLoading(true)
    try {
      await rsvpEvent(id, status)
      const { data } = await getRsvp(id)
      setRsvp(data)
    } catch (err) {
      setError(err.response?.data?.detail || 'RSVP failed.')
    } finally {
      setRsvpLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    )
  }

  if (!event) {
    return (
      <div className="card text-center py-12 text-gray-400">
        <p>Event not found.</p>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="btn-secondary text-sm py-1.5 px-3">
          ← Back
        </button>
        {isAdmin && (
          <Link to={`/admin/events/${event.id}/edit`} className="btn-secondary text-sm py-1.5 px-3">
            ✏️ Edit Event
          </Link>
        )}
        {(isAdmin || isPO) && (
          <Link to={`/attendance/${event.id}`} className="btn-primary text-sm py-1.5 px-3">
            📋 Attendance
          </Link>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="card space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
          <span className="badge bg-indigo-100 text-indigo-700 text-xs">{event.target_audience}</span>
        </div>

        {event.description && (
          <p className="text-gray-600 leading-relaxed">{event.description}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <span>📅</span>
            <span>{formatDate(event.date)}</span>
          </div>
          {event.time && (
            <div className="flex items-center gap-2">
              <span>🕐</span>
              <span>{formatTime(event.time)}</span>
            </div>
          )}
          {event.location && (
            <div className="flex items-center gap-2">
              <span>📍</span>
              <span>{event.location}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span>👥</span>
            <span>
              {event.going_count ?? 0}
              {event.max_capacity ? `/${event.max_capacity}` : ''} going
            </span>
          </div>
        </div>

        {event.assigned_officers?.length > 0 && (
          <div className="text-sm text-gray-500">
            <span className="font-medium">Program Officers: </span>
            {event.assigned_officers.map((o) => o.name).join(', ')}
          </div>
        )}
      </div>

      {isMemberOrVolunteer && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-900">Your RSVP</h2>

          {rsvp?.rsvp_status === 'waitlisted' && (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-3 rounded-lg text-sm">
              ⏳ You are on the waitlist. You&apos;ll be notified if a spot opens up.
            </div>
          )}

          {rsvp?.rsvp_status && (
            <p className="text-sm text-gray-600">
              Current status:{' '}
              <span className="font-medium capitalize text-indigo-600">{rsvp.rsvp_status.replace('_', ' ')}</span>
            </p>
          )}

          <div className="flex gap-3">
            <button
              className="btn-success flex-1"
              onClick={() => handleRsvp('going')}
              disabled={rsvpLoading || rsvp?.rsvp_status === 'going'}
            >
              ✓ Going
            </button>
            <button
              className="btn-secondary flex-1"
              onClick={() => handleRsvp('not_going')}
              disabled={rsvpLoading || rsvp?.rsvp_status === 'not_going'}
            >
              ✗ Not Going
            </button>
          </div>

          {(rsvp?.rsvp_status === 'going' || rsvp?.rsvp_status === 'waitlisted') && rsvp?.qr_code_string && (
            <div className="flex flex-col items-center gap-3 pt-4 border-t border-gray-100">
              <p className="text-sm font-medium text-gray-700">Your Check-in QR Code</p>
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-sm">
                <QRCodeSVG value={rsvp.qr_code_string} size={200} />
              </div>
              <p className="text-xs text-gray-400">Show this QR code at the event entrance</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
