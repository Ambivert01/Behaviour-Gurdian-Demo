const Session = require('../models/Session');
const { analyzeDemoPatterns } = require('../utils/scamRules');

// ✅ ALL FUNCTIONS DEFINED
async function scoreSession(req, res) {
  try {
    const { events, sessionId, url } = req.body;
    
    if (!events || events.length === 0) {
      return res.status(400).json({ success: false, message: 'No events' });
    }

    const { score, riskLevel, reasons } = analyzeDemoPatterns(events);

    res.json({
      success: true,
      data: { score, riskLevel, reasons, sessionId }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
}

async function getSessions(req, res) {
  try {
    const sessions = await Session.find().sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, data: sessions });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
}

async function getSession(req, res) {
  try {
    const session = await Session.findById(req.params.id);
    res.json({ success: true, data: session || {} });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
}

// ✅ PROPER EXPORTS
module.exports = {
  scoreSession,
  getSessions,
  getSession
};
