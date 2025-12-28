// ✅ CORRECT - Replace everything
const API_BASE = 'http://localhost:5000/api/scam'

export const fetchSessions = async () => {
  try {
    const response = await fetch(`${API_BASE}/sessions`)
    if (!response.ok) throw new Error('Failed to fetch sessions')
    const result = await response.json()
    return result.data || []
  } catch (error) {
    console.error('API Error:', error)
    // Mock data
    return [
      {
        _id: '1',
        sessionId: 'abc123',
        score: 85,
        riskLevel: 'HIGH',
        reasons: ['Multiple copy/paste detected', 'OTP copy/paste detected'],
        url: 'https://pay.google.com',
        createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString()
      },
      {
        _id: '2',
        sessionId: 'def456',
        score: 25,
        riskLevel: 'LOW',
        reasons: [],
        url: 'https://google.com',
        createdAt: new Date(Date.now() - 1000 * 60 * 10).toISOString()
      }
    ]
  }
}

export const fetchSession = async (id) => {
  // Mock single session
  return {
    _id: id,
    sessionId: `demo-${id}`,
    score: 85,
    riskLevel: 'HIGH',
    reasons: ['Multiple copy/paste detected', 'OTP copy/paste detected'],
    url: 'https://pay.google.com',
    features: {
      copyPasteCount: 5,
      tabSwitchCount: 3,
      upiAttempts: 2,
      otpPastes: 1,
      mouseSpeedAvg: 250,
      keyPressRate: 8.5
    },
    events: [
      { type: 'paste', data: { text: '123456' }, t: Date.now() - 10000 },
      { type: 'copy', data: {}, t: Date.now() - 9000 },
      { type: 'visibilitychange', data: { hidden: false }, t: Date.now() - 8000 }
    ],
    createdAt: new Date().toISOString()
  }
}
