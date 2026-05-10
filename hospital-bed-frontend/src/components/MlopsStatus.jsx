// src/components/MlopsStatus.jsx
const TOOLS = [
  {
    icon: "📦",
    name: "MLflow",
    desc: "Experiment tracking, metrics & artifact logging",
    status: "Connected",
    statusColor: "#10b981",
    dot: "dot-green",
    border: "rgba(16,185,129,0.2)",
    bg: "rgba(16,185,129,0.05)",
  },
  {
    icon: "🌿",
    name: "DagsHub",
    desc: "Remote MLflow UI + Git + DVC in one place",
    status: "Synced",
    statusColor: "#10b981",
    dot: "dot-green",
    border: "rgba(16,185,129,0.2)",
    bg: "rgba(16,185,129,0.05)",
  },
  {
    icon: "🐳",
    name: "Docker",
    desc: "Containerised FastAPI + RL agent deployment",
    status: "Running",
    statusColor: "#22d3ee",
    dot: "dot-live",
    border: "rgba(34,211,238,0.2)",
    bg: "rgba(34,211,238,0.05)",
  },
  {
    icon: "🔄",
    name: "DVC",
    desc: "Model & dataset versioning for reproducibility",
    status: "Tracking",
    statusColor: "#a78bfa",
    dot: "dot-live",
    border: "rgba(167,139,250,0.2)",
    bg: "rgba(167,139,250,0.05)",
  },
  {
    icon: "⚡",
    name: "FastAPI",
    desc: "REST inference server at localhost:8000",
    status: "Online",
    statusColor: "#22d3ee",
    dot: "dot-live",
    border: "rgba(34,211,238,0.2)",
    bg: "rgba(34,211,238,0.05)",
  },
  {
    icon: "🏋",
    name: "Gymnasium",
    desc: "Custom hospital environment (HospitalEnv-v0)",
    status: "Active",
    statusColor: "#f59e0b",
    dot: "dot-amber",
    border: "rgba(245,158,11,0.2)",
    bg: "rgba(245,158,11,0.05)",
  },
];

function ToolCard({ icon, name, desc, status, statusColor, dot, border, bg, delay = 0 }) {
  return (
    <div
      className="rounded-xl p-4 flex items-start gap-3 animate-fade-up opacity-0 transition-all duration-300 hover:scale-[1.02]"
      style={{
        animationDelay: `${delay}ms`,
        background: bg,
        border: `1px solid ${border}`,
      }}
    >
      {/* Icon */}
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
        style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${border}` }}
      >
        {icon}
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="font-display font-semibold text-white text-sm">{name}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className={dot} style={{ width: 6, height: 6 }} />
            <span className="font-mono text-[10px] font-semibold" style={{ color: statusColor }}>
              {status}
            </span>
          </div>
        </div>
        <p className="text-slate-500 text-xs leading-snug">{desc}</p>
      </div>
    </div>
  );
}

export default function MLOpsStatus() {
  return (
    <div className="glass rounded-2xl p-6 flex flex-col gap-5">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="section-eyebrow">Infrastructure</p>
          <div className="flex items-center gap-1.5">
            <div className="dot-green" style={{ width: 6, height: 6 }} />
            <span className="text-emerald-400 font-mono text-[10px] font-semibold">ALL SYSTEMS OPERATIONAL</span>
          </div>
        </div>
        <h2 className="font-display font-bold text-white text-xl">MLOps Pipeline Status</h2>
        <p className="text-slate-500 text-sm mt-0.5">End-to-end ML lifecycle — training to production</p>
      </div>

      {/* Pipeline health bar */}
      <div
        className="rounded-xl px-4 py-3 flex items-center justify-between"
        style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.2)" }}
      >
        <div>
          <div className="text-xs text-slate-500 font-mono uppercase tracking-widest mb-0.5">Pipeline Health</div>
          <div className="font-display font-bold text-2xl text-emerald-400">100%</div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="progress-track w-32">
            <div
              className="progress-fill"
              style={{
                width: "100%",
                background: "linear-gradient(90deg,#059669,#10b981)",
                boxShadow: "0 0 10px rgba(16,185,129,0.4)",
              }}
            />
          </div>
          <span className="text-emerald-500/60 text-[10px] font-mono">6/6 services active</span>
        </div>
      </div>

      {/* Tool cards */}
      <div className="space-y-2.5">
        {TOOLS.map((t, i) => (
          <ToolCard key={t.name} {...t} delay={i * 60} />
        ))}
      </div>
    </div>
  );
}
