// src/App.jsx
import { useState, useEffect, Component } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import DashboardCards from "./components/DashboardCards";
import PredictionForm from "./components/PredictionForm";
import MetricsChart from "./components/MetricsCharts";       // file = MetricsCharts.jsx
import MLOpsStatus from "./components/MlopsStatus";          // file = MlopsStatus.jsx
import ArchitectureFlow from "./components/ArchitectureFlow";
import "./index.css";

// ─── Error Boundary ───────────────────────────────────────────────────────────
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="glass rounded-2xl p-6 text-center border border-red-500/30">
          <p className="text-red-400 font-semibold text-sm font-mono">
            ⚠ Component failed to render
          </p>
          <p className="text-red-300/60 text-xs mt-1">
            {this.state.error?.message || "Unknown error"}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function Safe({ children }) {
  return <ErrorBoundary>{children}</ErrorBoundary>;
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#030712] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
          <p className="text-cyan-400 text-xs font-mono tracking-widest uppercase">
            Initialising Hospital AI…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white">

      <Safe><Header /></Safe>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">

        <Safe><DashboardCards /></Safe>

        <Safe><PredictionForm /></Safe>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Safe><MetricsChart /></Safe>
          <Safe><MLOpsStatus /></Safe>
        </div>

        <Safe><ArchitectureFlow /></Safe>

      </main>

      <Safe><Footer /></Safe>

    </div>
  );
}
