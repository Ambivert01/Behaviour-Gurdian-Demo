import { useState, useEffect, useRef, useCallback } from 'react';

export default function HackathonDemo() {
  const [formData, setFormData] = useState({ upi: '', amount: '', otp: '' });
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [riskReasons, setRiskReasons] = useState([]);
  const [isRisky, setIsRisky] = useState(false);
  
  // Event tracking
  const eventsRef = useRef([]);
  const eventIdRef = useRef(0);
  const backspaceCounts = useRef({ upi: 0, amount: 0, otp: 0 });

  const trackEvent = useCallback((type, data) => {
    const event = { id: eventIdRef.current++, type, data: data || {}, t: Date.now() };
    eventsRef.current = [...eventsRef.current.slice(-10), event];
  }, []);

  useEffect(() => {
    const inputs = document.querySelectorAll('input');
    
    inputs.forEach(input => {
      const field = input.name;
      
      // PASTE
      input.addEventListener('paste', (e) => {
        e.preventDefault();
        trackEvent('paste', { text: e.clipboardData.getData('text'), field });
      });
      
      // COPY
      input.addEventListener('copy', () => trackEvent('copy', { field }));
      
      // BACKSPACE (4+ risky)
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' || e.key === 'Delete') {
          backspaceCounts.current[field]++;
          if (backspaceCounts.current[field] >= 4) {
            trackEvent('backspace_excessive', { count: backspaceCounts.current[field], field });
          }
        }
      });
    });

    return () => {
      // Cleanup
    };
  }, [trackEvent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // FINAL AI CHECK at submit time
    try {
      const response = await fetch('http://localhost:5000/api/scam/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          events: eventsRef.current,
          sessionId: 'submit-check-' + Date.now(),
          formData
        })
      });
      
      const data = await response.json();
      
      if (data.data.score > 25 || data.data.reasons.length > 0) {
        // RISKY - Show confirm dialog
        setRiskReasons(data.data.reasons);
        setIsRisky(true);
        setShowConfirmDialog(true);
      } else {
        // SAFE - Direct success
        alert(`✅ Payment Success!\n₹${formData.amount} → ${formData.upi}`);
        resetForm();
      }
    } catch (error) {
      // Offline demo - assume safe
      alert(`✅ Payment Success!\n₹${formData.amount} → ${formData.upi}`);
      resetForm();
    }
  };

  const confirmPayment = () => {
    alert(`⚠️ RISK CONFIRMED - Payment Processed\n₹${formData.amount} → ${formData.upi}\n\nReview advised!`);
    resetForm();
    setShowConfirmDialog(false);
  };

  const cancelPayment = () => {
    setShowConfirmDialog(false);
    setRiskReasons([]);
    setIsRisky(false);
  };

  const resetForm = () => {
    setFormData({ upi: '', amount: '', otp: '' });
    eventsRef.current = [];
    eventIdRef.current = 0;
    Object.keys(backspaceCounts.current).forEach(k => backspaceCounts.current[k] = 0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-8">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-black bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4">
            🏦 UPI Payment
          </h1>
          <p className="text-lg text-gray-600">AI Fraud Detection Active</p>
        </div>

        {/* 📱 CLEAN UPI FORM */}
        <form onSubmit={handleSubmit} className="bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl p-10 space-y-6">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">👤 UPI ID</label>
            <input 
              name="upi" 
              type="text" 
              value={formData.upi}
              onChange={(e) => setFormData({...formData, upi: e.target.value})}
              className="w-full p-5 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 transition-all text-lg"
              placeholder="user@paytm" 
              required 
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">💰 Amount</label>
            <input 
              name="amount" 
              type="number" 
              value={formData.amount}
              onChange={(e) => setFormData({...formData, amount: e.target.value})}
              className="w-full p-5 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-green-100 focus:border-green-400 transition-all text-lg"
              placeholder="1000" 
              min="1" 
              required 
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">🔐 OTP</label>
            <input 
              name="otp" 
              type="text" 
              value={formData.otp}
              onChange={(e) => setFormData({...formData, otp: e.target.value})}
              className="w-full p-6 border-3 border-orange-200 rounded-2xl text-3xl font-mono text-center tracking-widest focus:border-red-400 focus:ring-4 focus:ring-red-100 transition-all bg-orange-50"
              placeholder="123456" 
              maxLength="6" 
              required 
            />
          </div>

          <button 
            type="submit"
            className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white py-6 rounded-2xl text-xl font-black shadow-2xl hover:shadow-3xl hover:-translate-y-1 transition-all duration-300"
          >
            🚀 CONFIRM PAYMENT ₹{formData.amount || 0}
          </button>
        </form>
      </div>

      {/* 🚨 RISK CONFIRM DIALOG */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={cancelPayment}>
          <div className="bg-gradient-to-br from-red-500 to-orange-500 text-white rounded-3xl p-10 max-w-md mx-4 shadow-2xl animate-pulse max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="text-6xl mb-6 mx-auto">🚨</div>
            <h2 className="text-3xl font-black mb-6 text-center">SUSPICIOUS ACTIVITY!</h2>
            
            <div className="space-y-4 mb-8">
              <div className="bg-white/20 p-4 rounded-2xl text-xl">
                <div className="font-black text-2xl mb-2">AI Fraud Alert</div>
                <div className="text-lg opacity-90">Unusual behavior detected</div>
              </div>
              
              <div className="space-y-2">
                {riskReasons.map((reason, i) => (
                  <div key={i} className="flex items-center p-3 bg-white/20 rounded-xl">
                    <div className="w-2 h-2 bg-white rounded-full mr-4"></div>
                    <span className="font-semibold">{reason}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button 
                onClick={cancelPayment}
                className="bg-white/30 backdrop-blur-sm text-white py-4 rounded-2xl font-bold hover:bg-white/50 transition-all"
              >
                ❌ Cancel
              </button>
              <button 
                onClick={confirmPayment}
                className="bg-gradient-to-r from-yellow-400 to-orange-500 text-black py-4 rounded-2xl font-black shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all"
              >
                ✅ Confirm & Pay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
