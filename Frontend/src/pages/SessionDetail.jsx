import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { fetchSession } from '../hooks/useScamAPI'
import EventTimeline from '../components/SessionView/EventTimeline'
import BehaviourHeatmap from '../components/SessionView/BehaviourHeatmap'
import FeaturesTable from '../components/SessionView/FeaturesTable'

export default function SessionDetail() {
  const { id } = useParams()
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadSession = useCallback(async () => {
    try {
      const data = await fetchSession(id)
      setSession(data)
    } catch (error) {
      console.error('Failed to load session:', error)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadSession()
  }, [loadSession])

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!session) {
    return <div className="text-center py-12 text-gray-500">Session not found</div>
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-8">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className={`inline-flex px-4 py-2 rounded-full text-sm font-bold mb-3 ${
              session.riskLevel === 'HIGH' ? 'bg-red-100 text-red-800' :
              session.riskLevel === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
              'bg-green-100 text-green-800'
            }`}>
              {session.riskLevel} RISK
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Session #{session.sessionId?.slice(-8) || session._id?.slice(-8)}
            </h1>
            <p className="text-gray-500">
              {new Date(session.createdAt).toLocaleString()} • {session.url || 'Unknown'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold text-gray-900 mb-1">
              {session.score}/100
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div 
                className="bg-linear-to-r from-green-400 to-red-500 h-3 rounded-full transition-all"
                style={{ width: `${Math.min(session.score, 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Timeline */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Event Timeline</h3>
          <EventTimeline events={session.events || []} />
        </div>

        {/* Features Table */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Behaviour Features</h3>
          <FeaturesTable features={session.features || {}} />
        </div>
      </div>

      {/* Heatmap + Reasons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Activity Heatmap</h3>
          <BehaviourHeatmap session={session} />
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Why Flagged?</h3>
          <div className="space-y-3">
            {session.reasons?.length > 0 ? (
              session.reasons.map((reason, idx) => (
                <div key={idx} className="flex items-start space-x-3 p-4 bg-orange-50 border border-orange-200 rounded-lg">
                  <div className="w-2 h-2 bg-orange-500 rounded-full mt-2 shrink-0"></div>
                  <p className="text-gray-900">{reason}</p>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p>No specific reasons flagged</p>
                <p className="text-sm mt-1">Normal behaviour detected</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
