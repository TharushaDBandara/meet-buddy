import { useEffect, useState } from 'react'
import { getPendingUsers, updateUserStatus } from '../services/api'

export default function PendingApprovals() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState({})

  const fetchPending = async () => {
    setLoading(true)
    try {
      const { data } = await getPendingUsers()
      setUsers(Array.isArray(data) ? data : data.users ?? [])
    } catch {
      setError('Failed to load pending users.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchPending() }, [])

  const handleAction = async (id, action) => {
    setActionLoading((prev) => ({ ...prev, [id]: action }))
    try {
      await updateUserStatus(id, action)
      await fetchPending()
    } catch (err) {
      setError(err.response?.data?.detail || 'Action failed.')
    } finally {
      setActionLoading((prev) => { const n = { ...prev }; delete n[id]; return n })
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Pending Approvals</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      ) : users.length === 0 ? (
        <div className="card text-center py-12 text-gray-400">
          <p className="text-4xl mb-2">✅</p>
          <p>No pending approvals. All caught up!</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-100">
          <table className="min-w-full divide-y divide-gray-100 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Name', 'NIC', 'Phone', 'Email', 'Role', 'Registered', 'Actions'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">{u.name}</td>
                  <td className="px-4 py-3 text-gray-600">{u.nic}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{u.phone}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="badge bg-gray-100 text-gray-700 capitalize">
                      {u.role?.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex gap-2">
                      <button
                        className="btn-success text-xs py-1 px-3"
                        onClick={() => handleAction(u.id, 'approve')}
                        disabled={!!actionLoading[u.id]}
                      >
                        {actionLoading[u.id] === 'approve' ? '…' : '✓ Approve'}
                      </button>
                      <button
                        className="btn-danger text-xs py-1 px-3"
                        onClick={() => handleAction(u.id, 'reject')}
                        disabled={!!actionLoading[u.id]}
                      >
                        {actionLoading[u.id] === 'reject' ? '…' : '✗ Reject'}
                      </button>
                    </div>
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
