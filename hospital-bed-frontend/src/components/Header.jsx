// src/components/Header.jsx
import { useState, useEffect } from "react";
import axios from "axios";

const BADGES = [
  { label: "Q-Learning",  color: "badge-cyan"    },
  { label: "MLflow",      color: "badge-purple"  },
  { label: "DagsHub",     color: "badge-emerald" },
  { label: "Docker",      color: "badge-amber"   },
  { label: "FastAPI",     color: "badge-cyan"    },
  { label: "LIVE",        color: "badge-red"     },
];

export default function Header() {
  const [apiStatus, setApiStatus] = useState("checking"); // "online" | "offline" | "checking"

  useEffect(() => {
    const check = () => {
      axios
        .get("http://localhost:8000/health", { timeout: 3000 })
        .then(() => setApiStatus("online"))
        .catch(() => setApiStatus("offline"));
    };
    check();
    const t = setInterval(check, 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <header
      style={{
        background:
          "linear-gradient(180deg, rgba(8,145,178,0.08) 0%, rgba(3,7,18,0) 100%)",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      {/* ── Top bar ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4 flex items-center justify-between gap-4">

        {/* Logo mark */}
        <div className="flex items-center gap-3">
          <div
            style={{
              width: 38, height: 38, borderRadius: 10,
              background: "linear-gradient(135deg,#0891b2,#7c3aed)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 0 20px rgba(8,145,178,0.4)",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
            </svg>
          </div>
          <div>
            <span
              className="font-display font-bold text-white text-base tracking-tight"
              style={{ letterSpacing: "-0.02em" }}
            >
              MedRL
            </span>
            <span
              className="hidden sm:inline ml-2 font-mono text-xs text-slate-500"
            >
              v1.0.0
            </span>
          </div>
        </div>

        {/* API status pill */}
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-full"
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {apiStatus === "checking" && (
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          )}
          {apiStatus === "online" && <div className="dot-green" />}
          {apiStatus === "offline" && <div className="dot-red" />}
          <span className="font-mono text-xs text-slate-400 whitespace-nowrap">
            {apiStatus === "checking" && "Connecting…"}
            {apiStatus === "online"   && "API · 8000 ·  ONLINE"}
            {apiStatus === "offline"  && "API · OFFLINE"}
          </span>
        </div>
      </div>

      {/* ── Hero block ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-10 pt-4">

        {/* Eyebrow */}
        <p className="section-eyebrow mb-4 animate-fade-up opacity-0 delay-100">
          Reinforcement Learning · MLOps · Healthcare AI
        </p>

        {/* Title */}
        <h1
          className="font-display font-extrabold leading-tight mb-3 animate-fade-up opacity-0 delay-200"
          style={{
            fontSize: "clamp(2rem, 5vw, 3.5rem)",
            letterSpacing: "-0.03em",
          }}
        >
          Smart Hospital{" "}
          <span className="text-gradient-cyan">Bed Allocation</span>
        </h1>

        {/* Subtitle */}
        <p
          className="text-slate-400 mb-6 max-w-2xl leading-relaxed animate-fade-up opacity-0 delay-300"
          style={{ fontSize: "clamp(0.9rem, 2vw, 1.05rem)" }}
        >
          A Q-Learning RL agent trained over{" "}
          <span className="text-cyan-400 font-semibold">500 episodes</span> to
          optimally allocate ICU, General, and Emergency beds — tracked with{" "}
          <span className="text-purple-400 font-semibold">MLflow</span>,
          versioned via{" "}
          <span className="text-emerald-400 font-semibold">DVC</span> &amp;
          deployed on{" "}
          <span className="text-amber-400 font-semibold">Docker</span>.
        </p>

        {/* Badge pills */}
        <div className="flex flex-wrap gap-2 animate-fade-up opacity-0 delay-400">
          {BADGES.map((b) => (
            <span key={b.label} className={`badge ${b.color}`}>
              <span
                className="inline-block w-1.5 h-1.5 rounded-full"
                style={{
                  background: "currentColor",
                  boxShadow: "0 0 6px currentColor",
                }}
              />
              {b.label}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
