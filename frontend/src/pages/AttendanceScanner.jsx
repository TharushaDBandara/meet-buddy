import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Html5QrcodeScanner } from 'html5-qrcode'
import { scanQr, manualAttendance, getAttendees, exportAttendance, getEvent } from '../services/api'

const TABS = ['QR Scanner', 'Manual Entry', 'Attendee List']

function ScannerTab({ eventId }) {
  const [result, setResult] = useState(null)
  const processingRef = useRef(false)
  const scannerRef = useRef(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    if (mountedRef.current) return
    mountedRef.current = true

    const scanner = new Html5QrcodeScanner(
      'qr-reader',
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    )
    scannerRef.current = scanner

    scanner.render(
      async (decodedText) => {
        if (processingRef.current) return
        processingRef.current = true
        try {
          const { data } = await scanQr(decodedText)
          setResult({ type: 'success', message: data.message || `✅ Attendance marked for ${data.user_name ?? 'user'}` })
        } catch (err) {
          const detail = err.response?.data?.detail ?? 'Scan failed.'
          const isAlready = typeof detail === 'string' && detail.toLowerCase().includes('already')
          setResult({ type: isAlready ? 'warning' : 'error', message: detail })
        } finally {
          processingRef.current = false
        }
      },
      () => {}
    )

    return () => {
      mountedRef.current = false
      scanner.clear().catch(() => {})
    }
  }, [eventId])

  const reset = () => setResult(null)

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Point the camera at an attendee&apos;s QR code to mark attendance.</p>
      <div id="qr-reader" className="rounded-xl overflow-hidden border border-gray-200" />
      {result && (
        <div
          className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center justify-between gap-3 ${
            result.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : result.type === 'warning'
              ? 'bg-yellow-50 text-yellow-800 border border-yellow-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <span>{result.message}</span>
          <button onClick={reset} className="text-xs underline shrink-0">
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}

function ManualTab({ eventId }) {
  const [identifier, setIdentifier] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!identifier.trim()) return
    setLoading(true)
    setResult(null)
    try {
      const { data } = await manualAttendance(eventId, identifier.trim())
      // API returns a list of AttendeeOut objects
      const attendees = Array.isArray(data) ? data : [data]
      const names = attendees.map((a) => a.name).filter(Boolean).join(', ')
      setResult({ type: 'success', message: `✅ Attendance marked for ${names || 'user(s)'}` })
      setIdentifier('')
    } catch (err) {
      const detail = err.response?.data?.detail ?? 'Not found.'
      setResult({ type: 'error', message: typeof detail === 'string' ? detail : 'Error marking attendance.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4 max-w-md">
      <p className="text-sm text-gray-500">Enter the attendee&apos;s name or NIC number to mark attendance manually.</p>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          className="input-field flex-1"
          placeholder="Name or NIC…"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />
        <button type="submit" className="btn-primary px-5" disabled={loading}>
          {loading ? '…' : 'Mark'}
        </button>
      </form>
      {result && (
        <div
          className={`px-4 py-3 rounded-lg text-sm ${
            result.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {result.message}
        </div>
      )}
    </div>
  )
}

function AttendeesTab({ eventId }) {
  const [attendees, setAttendees] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getAttendees(eventId)
      .then(({ data }) => setAttendees(Array.isArray(data) ? data : data.attendees ?? []))
      .catch(() => setError('Failed to load attendees.'))
      .finally(() => setLoading(false))
  }, [eventId])

  const handleExport = async () => {
    setExporting(true)
    try {
      await exportAttendance(eventId)
    } catch {
      setError('Export failed.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{attendees.length} attendees</p>
        <button className="btn-secondary text-sm py-1.5" onClick={handleExport} disabled={exporting}>
          {exporting ? '…' : '⬇️ Export XLSX'}
        </button>
      </div>
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : attendees.length === 0 ? (
        <p className="text-center text-gray-400 py-8">No attendees yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-100">
          <table className="min-w-full divide-y divide-gray-100 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Name', 'NIC', 'Check-in Time'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {attendees.map((a, i) => (
                <tr key={a.id ?? i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{a.name ?? a.user_name}</td>
                  <td className="px-4 py-3 text-gray-600">{a.nic ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {a.attended_at ? new Date(a.attended_at).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function AttendanceScanner() {
  const { eventId } = useParams()
  const [activeTab, setActiveTab] = useState(0)
  const [event, setEvent] = useState(null)

  useEffect(() => {
    getEvent(eventId)
      .then(({ data }) => setEvent(data))
      .catch(() => {})
  }, [eventId])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
        {event && (
          <p className="text-gray-500 text-sm mt-1">{event.title}</p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 gap-0">
        {TABS.map((tab, i) => (
          <button
            key={tab}
            onClick={() => setActiveTab(i)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === i
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div>
        {activeTab === 0 && <ScannerTab eventId={eventId} />}
        {activeTab === 1 && <ManualTab eventId={eventId} />}
        {activeTab === 2 && <AttendeesTab eventId={eventId} />}
      </div>
    </div>
  )
}
