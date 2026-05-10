// src/components/ArchitectureFlow.jsx

const STEPS = [
  {
    step: "01",
    icon: "🏋",
    label: "Environment",
    sub: "HospitalEnv-v0",
    desc: "Custom Gymnasium environment simulating hospital dynamics, bed states and patient queues.",
    color: "#f59e0b",
    border: "rgba(245,158,11,0.25)",
    bg: "rgba(245,158,11,0.07)",
  },
  {
    step: "02",
    icon: "🤖",
    label: "Q-Learning Agent",
    sub: "Q-Table + ε-greedy",
    desc: "Agent explores state-action space over 500 episodes, updating Q-values via Bellman equation.",
    color: "#22d3ee",
    border: "rgba(34,211,238,0.25)",
    bg: "rgba(34,211,238,0.07)",
  },
  {
    step: "03",
    icon: "📦",
    label: "MLflow Logging",
    sub: "Metrics + Artifacts",
    desc: "Rewards, epsilon decay, Q-table snapshots and model artifacts logged per episode automatically.",
    color: "#a78bfa",
    border: "rgba(167,139,250,0.25)",
    bg: "rgba(167,139,250,0.07)",
  },
  {
    step: "04",
    icon: "🌿",
    label: "DagsHub Sync",
    sub: "Remote Tracking",
    desc: "MLflow experiments synced to DagsHub — version-controlled and shareable with collaborators.",
    color: "#10b981",
    border: "rgba(16,185,129,0.25)",
    bg: "rgba(16,185,129,0.07)",
  },
  {
    step: "05",
    icon: "🔄",
    label: "DVC Versioning",
    sub: "Data + Model Track",
    desc: "q_agent.pkl and environment datasets tracked with DVC for full reproducibility pipeline.",
    color: "#818cf8",
    border: "rgba(129,140,248,0.25)",
    bg: "rgba(129,140,248,0.07)",
  },
  {
    step: "06",
    icon: "⚡",
    label: "FastAPI Serving",
    sub: "REST Inference API",
    desc: "Trained model served via FastAPI — /allocate endpoint returns optimal action in <50ms.",
    color: "#06b6d4",
    border: "rgba(6,182,212,0.25)",
    bg: "rgba(6,182,212,0.07)",
  },
  {
    step: "07",
    icon: "🐳",
    label: "Docker Deploy",
    sub: "Containerised",
    desc: "Full stack containerised with Docker Compose — reproducible deployment anywhere.",
    color: "#f472b6",
    border: "rgba(244,114,182,0.25)",
    bg: "rgba(244,114,182,0.07)",
  },
];

function StepCard({ step, icon, label, sub, desc, color, border, bg, isLast }) {
  return (
    <div className="flex items-start gap-3 relative">
      {/* Connector line */}
      {!isLast && (
        <div
          className="absolute left-[19px] top-12 w-px"
          style={{
            height: "calc(100% - 8px)",
            background: `linear-gradient(180deg, ${color}60, transparent)`,
          }}
        />
      )}

      {/* Step number + icon */}
      <div className="flex flex-col items-center gap-1 shrink-0 z-10">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-lg font-mono font-bold"
          style={{
            background: bg,
            border: `1px solid ${border}`,
            boxShadow: `0 0 16px ${color}20`,
          }}
        >
          {icon}
        </div>
        <span className="font-mono text-[10px] font-bold" style={{ color: `${color}70` }}>
          {step}
        </span>
      </div>

      {/* Content */}
      <div className="pb-6 flex-1">
        <div
          className="rounded-xl p-4"
          style={{ background: bg, border: `1px solid ${border}` }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display font-bold text-white text-sm">{label}</span>
            <span
              className="font-mono text-[10px] px-2 py-0.5 rounded-full"
              style={{ background: `${color}15`, color, border: `1px solid ${color}30` }}
            >
              {sub}
            </span>
          </div>
          <p className="text-slate-500 text-xs leading-relaxed">{desc}</p>
        </div>
      </div>
    </div>
  );
}

export default function ArchitectureFlow() {
  const half = Math.ceil(STEPS.length / 2);
  const left = STEPS.slice(0, half);
  const right = STEPS.slice(half);

  return (
    <section>
      <div className="mb-5">
        <p className="section-eyebrow mb-1">System Design</p>
        <h2 className="font-display font-bold text-white text-xl">
          End-to-End MLOps Architecture
        </h2>
        <p className="text-slate-500 text-sm mt-1">
          Full pipeline from RL environment training to live REST API inference
        </p>
      </div>

      <div className="glass rounded-2xl p-6">
        {/* Top summary strip */}
        <div
          className="rounded-xl p-4 mb-6 flex flex-wrap items-center gap-3"
          style={{ background: "rgba(34,211,238,0.04)", border: "1px solid rgba(34,211,238,0.12)" }}
        >
          {STEPS.map((s, i) => (
            <div key={s.label} className="flex items-center gap-2">
              <span
                className="font-mono text-xs px-2.5 py-1 rounded-lg font-semibold"
                style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.color }}
              >
                {s.label}
              </span>
              {i < STEPS.length - 1 && (
                <span className="text-slate-700 text-sm">→</span>
              )}
            </div>
          ))}
        </div>

        {/* Two-column step list */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
          <div>
            {left.map((s, i) => (
              <StepCard key={s.step} {...s} isLast={i === left.length - 1 && right.length === 0} />
            ))}
          </div>
          <div>
            {right.map((s, i) => (
              <StepCard key={s.step} {...s} isLast={i === right.length - 1} />
            ))}
          </div>
        </div>

        {/* Tech stack footer */}
        <div
          className="mt-4 rounded-xl p-4"
          style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.05)" }}
        >
          <p className="text-slate-600 text-xs font-mono uppercase tracking-widest mb-2">
            Technology Stack
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              "Python 3.10", "FastAPI", "Uvicorn", "Q-Learning", "Gymnasium",
              "MLflow", "DagsHub", "DVC", "Docker", "React 19", "Vite", "Tailwind CSS", "Recharts",
            ].map((t) => (
              <span
                key={t}
                className="font-mono text-[10px] px-2 py-0.5 rounded"
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "#64748b",
                }}
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
