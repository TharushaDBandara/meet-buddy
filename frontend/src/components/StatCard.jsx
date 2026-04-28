export default function StatCard({ title, value, icon, colorClass = 'bg-indigo-100 text-indigo-600' }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 ${colorClass}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 font-medium">{title}</p>
        <p className="text-3xl font-bold text-gray-900">{value ?? '—'}</p>
      </div>
    </div>
  )
}
