import { useState, useEffect } from 'react'
import SessionCard from '../components/SessionCard/SessionCard'
import { fetchSessions } from '../hooks/useScamAPI'

// Mock fallback data
const mockSessions = [
  {
    _id: 'mock1',
    sessionId: 'mock-123',
    score: 85,
    riskLevel: 'HIGH',
    reasons: ['Multiple copy/paste detected', 'OTP copy/paste detected'],
    url: 'https://pay.google.com',
    createdAt: new Date(Date.now() - 1000 * 60 * 5)
  },
  {
    _id: 'mock2',
    sessionId: 'mock-456',
    score: 45,
    riskLevel: 'MEDIUM',
    reasons: ['Frequent tab switching'],
    url: 'https://whatsapp.com',
    createdAt: new Date(Date.now() - 1000 * 60 * 10)
  }
];

function Dashboard() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riskStats, setRiskStats] = useState({ low: 0, medium: 0, high: 0 });

  const loadSessions = async () => {
    setLoading(true);
    try {
      const data = await fetchSessions();  // Backend API call
      setSessions(data);
      
      // Calculate stats
      const stats = data.reduce((acc, session) => {
        const level = session.riskLevel?.toLowerCase() || 'low';
        acc[level] = (acc[level] || 0) + 1;
        return acc;
      }, { low: 0, medium: 0, high: 0 });
      setRiskStats(stats);
    } catch (error) {
      console.log('API failed, using mock:', error);
      setSessions(mockSessions);
      setRiskStats({ low: 1, medium: 1, high: 1 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleRefresh = () => loadSessions();

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Total Sessions</h3>
          <p className="text-3xl font-bold text-green-600">{sessions.length}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">High Risk</h3>
          <p className="text-3xl font-bold text-red-600">{riskStats.high}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Medium Risk</h3>
          <p className="text-3xl font-bold text-yellow-600">{riskStats.medium}</p>
        </div>
      </div>

      {/* Sessions List */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Recent Sessions</h2>
            <p className="text-gray-500 mt-1">Real-time user behaviour monitoring</p>
          </div>
          <button 
            onClick={handleRefresh}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
          >
            🔄 Refresh
          </button>
        </div>
        <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
          {sessions.map((session) => (
            <SessionCard key={session._id || session.sessionId} session={session} />
          ))}
          {sessions.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p className="text-lg">No sessions yet</p>
              <p>Install Chrome extension to start monitoring</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
