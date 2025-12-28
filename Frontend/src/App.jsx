import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar/Navbar";
import Dashboard from "./pages/Dashboard";
import SessionDetail from "./pages/SessionDetail";
import HackathonDemo from "./pages/HackathonDemo";
import "./App.css";

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-gray-100">
        <Navbar />
        <main className="container mx-auto px-4 py-8 max-w-7xl">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/demo" element={<HackathonDemo />} />
            <Route path="/session/:id" element={<SessionDetail />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
