const express = require('express');
const router = express.Router();

router.post('/score', (req, res) => {
  const { events = [], sessionId, formData } = req.body;
  
  let score = 0;
  const reasons = [];
  
  console.log(`🔍 SUBMIT CHECK - ${sessionId}`);
  console.log('Events:', events.map(e => e.type));
  
  // Analyze ALL patterns at submit time
  events.forEach(event => {
    const { type, data } = event;
    
    if (type === 'paste') {
      score += 50;
      reasons.push('🚨 Paste detected in sensitive field');
    }
    if (type === 'backspace_excessive') {
      score += 30;
      reasons.push('🔙 Excessive backspace/deletions (4+)');
    }
    if (type === 'copy') {
      score += 25;
      reasons.push('📋 Suspicious copy activity');
    }
    if (type === 'typing_speed_change') {
      score += 35;
      reasons.push('⚡ Sudden typing speed change');
    }
    if (type === 'long_hesitation') {
      score += 20;
      reasons.push('⏳ Long hesitation detected');
    }
  });
  
  // Form data patterns
  if (formData?.otp === '123456' || formData?.otp === '000000') {
    score += 15;
    reasons.push('🔢 Sequential/test OTP pattern');
  }
  
  if (events.length > 15) {
    score += 10;
    reasons.push('📊 Too many events (automation)');
  }
  
  const riskLevel = score > 25 ? 'RISKY' : 'SAFE';
  
  console.log(`✅ Score: ${score} | Risk: ${riskLevel} | Reasons: ${reasons.length}`);
  
  res.json({
    success: true,
    data: {
      score,
      riskLevel,
      reasons: [...new Set(reasons.slice(0, 4))]
    }
  });
});

module.exports = router;
