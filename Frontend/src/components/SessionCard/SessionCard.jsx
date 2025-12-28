import { Link } from 'react-router-dom'

export default function SessionCard({ session }) {
  const getRiskColor = (riskLevel) => {
    switch (riskLevel) {
      case 'HIGH': return 'bg-red-100 border-red-200 text-red-800';
      case 'MEDIUM': return 'bg-yellow-100 border-yellow-200 text-yellow-800';
      default: return 'bg-green-100 border-green-200 text-green-800';
    }
  }

  return (
    <div className="p-6 hover:bg-gray-50 transition-all duration-200 group">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Risk Badge + URL */}
          <div className="flex items-center gap-3 mb-3">
            <div className={`px-3 py-1.5 rounded-full text-sm font-semibold ${getRiskColor(session.riskLevel)}`}>
              {session.riskLevel}
            </div>
            <div className="text-sm font-medium text-gray-900 truncate max-w-75">
              {session.url || 'Unknown domain'}
            </div>
          </div>

          {/* Score + Time */}
          <div className="flex items-center gap-6 text-sm text-gray-500 mb-4">
            <span className="font-semibold text-gray-900">
              Score: <span className="text-lg">{session.score || 0}</span>/100
            </span>
            <span>{new Date(session.createdAt).toLocaleString()}</span>
          </div>

          {/* Reasons */}
          {session.reasons?.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {session.reasons.slice(0, 3).map((reason, idx) => (
                <span 
                  key={idx} 
                  className="px-2.5 py-1 bg-orange-100 text-orange-800 text-xs rounded-md font-medium"
                >
                  {reason}
                </span>
              ))}
              {session.reasons.length > 3 && (
                <span className="px-2.5 py-1 bg-gray-100 text-xs rounded-md text-gray-500">
                  +{session.reasons.length - 3} more
                </span>
              )}
            </div>
          )}
        </div>
            <Link 
                  to={`/session/${session._id}`}
                    className="text-blue-600 hover:text-blue-800 font-semibold text-sm px-3 py-1.5 border border-blue-200 rounded-lg hover:bg-blue-50 transition-all group-hover:scale-105"
                    >
                    Details →
            </Link>
                    
      </div>
    </div>
  )
}
