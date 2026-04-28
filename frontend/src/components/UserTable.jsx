const STATUS_STYLES = {
  approved: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  rejected: 'bg-red-100 text-red-700',
  active: 'bg-green-100 text-green-700',
}

const ROLE_STYLES = {
  admin: 'bg-purple-100 text-purple-700',
  board_director: 'bg-blue-100 text-blue-700',
  program_officer: 'bg-indigo-100 text-indigo-700',
  member: 'bg-gray-100 text-gray-700',
  volunteer: 'bg-orange-100 text-orange-700',
}

export default function UserTable({ users, actions }) {
  if (!users?.length) {
    return <p className="text-center text-gray-400 py-8">No users found.</p>
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-100">
      <table className="min-w-full divide-y divide-gray-100 text-sm">
        <thead className="bg-gray-50">
          <tr>
            {['Name', 'Email', 'Role', 'Status', 'NIC', 'Phone', ...(actions ? ['Actions'] : [])].map(
              (h) => (
                <th
                  key={h}
                  className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-100">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">{u.name}</td>
              <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{u.email}</td>
              <td className="px-4 py-3">
                <span className={`badge ${ROLE_STYLES[u.role] ?? 'bg-gray-100 text-gray-700'}`}>
                  {u.role?.replace('_', ' ')}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className={`badge ${STATUS_STYLES[u.status] ?? 'bg-gray-100 text-gray-600'}`}>
                  {u.status}
                </span>
              </td>
              <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{u.nic}</td>
              <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{u.phone}</td>
              {actions && (
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex gap-2">{actions(u)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
