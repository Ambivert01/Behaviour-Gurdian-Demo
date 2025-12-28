const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  type: String,        // mousemove, keydown, copy, paste, visibilitychange
  data: mongoose.Schema.Types.Mixed,
  t: { type: Number, required: true }  // timestamp
});

const sessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  userAgent: String,
  ip: String,
  events: [eventSchema],
  features: {
    // Mouse patterns
    mouseSpeedAvg: Number,
    mouseSpeedStd: Number,
    clickBurstCount: Number,
    jitterScore: Number,
    
    // Keyboard patterns
    keyPressRate: Number,
    backspaceRate: Number,
    copyPasteCount: Number,
    otpPastes: Number,
    
    // Navigation patterns
    tabSwitchCount: Number,
    newTabCount: Number,
    domainChanges: Number,
    
    // UPI/India specific
    upiAttempts: Number,
    gpayOpens: Number,
    phonepeOpens: Number,
    
    // Form patterns
    formSubmits: Number,
    otpInputs: Number,
    sensitivePastes: Number
  },
  score: { type: Number, min: 0, max: 100 },
  riskLevel: { 
    type: String, 
    enum: ['LOW', 'MEDIUM', 'HIGH'], 
    default: 'LOW' 
  },
  reasons: [String],
  url: String,
  finalUrl: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

sessionSchema.index({ createdAt: -1 });
sessionSchema.index({ score: -1 });
sessionSchema.index({ sessionId: 1 });

module.exports = mongoose.model('Session', sessionSchema);
