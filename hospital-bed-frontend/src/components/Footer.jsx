// src/components/Footer.jsx
export default function Footer() {
  return (
    <footer
      className="mt-16"
      style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">

        {/* Top row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">

          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <div
                style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: "linear-gradient(135deg,#0891b2,#7c3aed)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
                </svg>
              </div>
              <span className="font-display font-bold text-white">MedRL</span>
            </div>
            <p className="text-slate-600 text-xs leading-relaxed">
              Smart Hospital Bed Allocation using Reinforcement Learning.<br/>
              An MLOps-grade AI system for healthcare resource management.
            </p>
          </div>

          {/* RL Summary */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-cyan-500/60 mb-3">
              RL Architecture
            </p>
            <ul className="space-y-1.5 text-xs text-slate-500">
              {[
                "Algorithm: Q-Learning (tabular)",
                "State space: 5-dimensional",
                "Action space: 3 discrete actions",
                "Episodes trained: 500",
                "Exploration: ε-greedy decay",
                "Reward: +10 ICU / +5 General / -5 Reject",
              ].map((l) => (
                <li key={l} className="flex items-start gap-1.5 font-mono">
                  <span className="text-cyan-500/40 mt-px">▸</span>
                  {l}
                </li>
              ))}
            </ul>
          </div>

          {/* MLOps Summary */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-purple-500/60 mb-3">
              MLOps Stack
            </p>
            <ul className="space-y-1.5 text-xs text-slate-500">
              {[
                "Experiment tracking: MLflow",
                "Remote registry: DagsHub",
                "Data versioning: DVC",
                "Containerisation: Docker",
                "API framework: FastAPI",
                "Environment: Gymnasium",
              ].map((l) => (
                <li key={l} className="flex items-start gap-1.5 font-mono">
                  <span className="text-purple-500/40 mt-px">▸</span>
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }} className="pt-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-slate-700 text-xs font-mono">
              Smart Hospital Bed Allocation · Reinforcement Learning + MLOps Project
            </p>
            <div className="flex items-center gap-4">
              {["FastAPI", "React", "MLflow", "Docker", "DVC"].map((t) => (
                <span key={t} className="text-slate-700 text-xs font-mono">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
