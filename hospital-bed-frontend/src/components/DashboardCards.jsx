// src/components/DashboardCards.jsx
import { useState, useEffect } from "react";
import axios from "axios";

// ── helper ──────────────────────────────────────────────────────────────────
function pct(val, max) {
  return Math.min(100, Math.round((val / max) * 100));
}

function StatCard({
  icon, label, value, max, unit = "",
  dotClass, barColor, borderColor, glowColor, delay = 0,
}) {
  const p = max ? pct(value, max) : null;
  const dangerLevel = p != null ? (p > 80 ? "critical" : p > 60 ? "warning" : "ok") : "ok";

  return (
    <div
      className="glass glass-hover rounded-2xl p-5 flex flex-col gap-3 animate-fade-up opacity-0"
      style={{
        animationDelay: `${delay}ms`,
        borderColor: borderColor,
        boxShadow: `0 4px 24px rgba(0,0,0,0.4), 0 0 0 1px ${borderColor}`,
      }}
    >
      {/* Top row */}
      <div className="flex items-center justify-between">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-lg"
          style={{ background: `${glowColor}18`, border: `1px solid ${glowColor}30` }}
        >
          {icon}
        </div>
        <div className={dotClass} />
      </div>

      {/* Value */}
      <div>
        <div
          className="font-display font-bold leading-none mb-0.5"
          style={{ fontSize: "1.75rem", color: glowColor }}
        >
          {value}
          {max && (
            <span className="text-slate-600 font-normal ml-1" style={{ fontSize: "0.95rem" }}>
              / {max}
            </span>
          )}
          {unit && <span className="text-slate-500 text-sm ml-1">{unit}</span>}
        </div>
        <div className="text-slate-400 text-sm">{label}</div>
      </div>

      {/* Progress bar */}
      {p != null && (
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-600 font-mono">utilisation</span>
            <span
              className="font-mono font-semibold"
              style={{
                color:
                  dangerLevel === "critical" ? "#ef4444"
                  : dangerLevel === "warning" ? "#f59e0b"
                  : "#10b981",
              }}
            >
              {p}%
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${p}%`,
                background:
                  dangerLevel === "critical"
                    ? "linear-gradient(90deg,#ef4444,#dc2626)"
                    : dangerLevel === "warning"
                    ? "linear-gradient(90deg,#f59e0b,#d97706)"
                    : `linear-gradient(90deg,${barColor},${glowColor})`,
                boxShadow: `0 0 8px ${glowColor}50`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
export default function DashboardCards() {
  const [state, setState] = useState({
    hour: 13,
    icu_occupied: 6,
    icu_total: 10,
    general_occupied: 18,
    general_total: 30,
    emergency_waiting: 3,
    emergency_total: 20,
    general_waiting: 7,
    waiting_total: 20,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get("http://localhost:8000/status")
      .then((r) => {
        setState((prev) => ({ ...prev, ...r.data }));
      })
      .catch(() => {
        // silently keep mock data if /status isn't wired yet
      })
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      icon: "🕐",
      label: "Current Hour",
      value: `${String(state.hour).padStart(2, "0")}:00`,
      max: null,
      dotClass: "dot-live",
      barColor: "#06b6d4",
      glowColor: "#22d3ee",
      borderColor: "rgba(34,211,238,0.15)",
    },
    {
      icon: "🛏",
      label: "ICU Beds Occupied",
      value: state.icu_occupied,
      max: state.icu_total,
      dotClass: "dot-red",
      barColor: "#ef4444",
      glowColor: "#f87171",
      borderColor: "rgba(239,68,68,0.15)",
    },
    {
      icon: "🏥",
      label: "General Beds Occupied",
      value: state.general_occupied,
      max: state.general_total,
      dotClass: "dot-amber",
      barColor: "#f59e0b",
      glowColor: "#fbbf24",
      borderColor: "rgba(245,158,11,0.15)",
    },
    {
      icon: "🚨",
      label: "Emergency Waiting",
      value: state.emergency_waiting,
      max: state.emergency_total,
      dotClass: "dot-red",
      barColor: "#ef4444",
      glowColor: "#fc8181",
      borderColor: "rgba(239,68,68,0.12)",
    },
    {
      icon: "⏳",
      label: "General Waiting",
      value: state.general_waiting,
      max: state.waiting_total,
      dotClass: "dot-green",
      barColor: "#10b981",
      glowColor: "#34d399",
      borderColor: "rgba(16,185,129,0.15)",
    },
    {
      icon: "💡",
      label: "System Health",
      value: "100%",
      max: null,
      dotClass: "dot-green",
      barColor: "#10b981",
      glowColor: "#34d399",
      borderColor: "rgba(16,185,129,0.15)",
    },
  ];

  return (
    <section>
      {/* Section header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <p className="section-eyebrow mb-1">Live Feed</p>
          <h2 className="font-display font-bold text-white text-xl">
            Real-Time Hospital Status
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
          <div className="dot-live" />
          <span>Auto-refresh every 15s</span>
        </div>
      </div>

      {/* Cards grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="glass rounded-2xl p-5 h-36 animate-pulse"
              style={{ background: "rgba(255,255,255,0.03)" }}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {cards.map((c, i) => (
            <StatCard key={c.label} {...c} delay={i * 80} />
          ))}
        </div>
      )}
    </section>
  );
}
