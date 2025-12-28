import { Link } from 'react-router-dom';

export default function Navbar() {
  return (
    <nav className="bg-white shadow-lg border-b border-gray-100 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-2">
            {/* ✅ FIXED: bg-gradient-to-r */}
            <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-white font-bold text-lg">SB</span>
            </div>
            <div>
              {/* ✅ FIXED: bg-gradient-to-r */}
              <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                SafeBehaviour
              </h1>
              <p className="text-xs text-gray-500 font-medium">AI Scam Detector</p>
            </div>
          </div>
          
          {/* 🔥 NEW: LIVE DEMO BUTTON + ROUTES */}
          <div className="flex items-center space-x-4">
            <Link 
              to="/demo" 
              className="px-6 py-2 bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-bold rounded-xl hover:shadow-lg hover:from-orange-600 hover:to-red-600 transition-all duration-200 transform hover:-translate-y-0.5"
            >
              🎬 LIVE DEMO
            </Link>
            <span className="px-4 py-2 bg-blue-100 text-blue-800 text-sm font-medium rounded-lg">
              Live Monitoring
            </span>
          </div>
        </div>
      </div>
    </nav>
  )
}
