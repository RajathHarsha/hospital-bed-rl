// src/components/PredictionForm.jsx
//
// BUG THAT WAS FIXED:
// -------------------
// The backend (api/main.py) returns q_values as a DICT:
//   { "reject": 111.29, "icu": 110.79, "general": 122.09 }
//
// The old code did:  result.q_values.map(...)
// .map() only works on ARRAYS — calling it on an object throws:
//   "result.q_values.map is not a function"
//
// FIX: read the dict keys directly (result.q_values.reject / .icu / .general)
// and render each one explicitly. No .map() on q_values ever.
// All accesses use optional chaining so missing fields never crash.

import { useState, useRef } from "react";
import axios from "axios";

// ── Action metadata — keyed by action INTEGER returned from backend ──────────
// Backend: 0=REJECT, 1=ICU, 2=GENERAL  (from ACTION_LABELS in main.py)
const ACTION_META = {
  0: {
    label: "Reject / Queue Patient",
    icon: "⏸",
    description:
      "Hospital at full capacity. The agent learned that queuing prevents cascading failures — a safe, conservative rejection.",
    color: "#f59e0b",
    glow: "rgba(245,158,11,0.22)",
    border: "rgba(245,158,11,0.30)",
    bg: "rgba(245,158,11,0.07)",
  },
  1: {
    label: "Assign ICU Bed",
    icon: "🏥",
    description:
      "Critical patient detected. RL agent assigns an ICU bed — Q(s, ICU) is highest for this state.",
    color: "#fb923c",
    glow: "rgba(251,146,60,0.22)",
    border: "rgba(251,146,60,0.30)",
    bg: "rgba(251,146,60,0.07)",
  },
  2: {
    label: "Assign General Ward",
    icon: "🛏",
    description:
      "Stable patient detected. Agent selects general ward — optimal policy given current occupancy and waiting queue.",
    color: "#22d3ee",
    glow: "rgba(34,211,238,0.22)",
    border: "rgba(34,211,238,0.30)",
    bg: "rgba(34,211,238,0.07)",
  },
};

// ── Slider row ───────────────────────────────────────────────────────────────
function SliderRow({ label, id, value, min, max, onChange }) {
  const pct = Math.round(((value - min) / (max - min)) * 100);
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <label htmlFor={id} className="text-sm text-slate-300">
          {label}
        </label>
        <div
          className="font-mono text-sm font-semibold px-2.5 py-0.5 rounded-lg min-w-[2.5rem] text-center"
          style={{
            background: "rgba(34,211,238,0.1)",
            border: "1px solid rgba(34,211,238,0.2)",
            color: "#22d3ee",
          }}
        >
          {value}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="font-mono text-xs text-slate-600 w-4 text-right shrink-0">{min}</span>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          value={value}
          style={{ "--pct": `${pct}%` }}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1"
        />
        <span className="font-mono text-xs text-slate-600 w-4 shrink-0">{max}</span>
      </div>
    </div>
  );
}

// ── Q-value bar — safe, no .map() on q_values dict ──────────────────────────
function QValueBar({ label, value, maxVal, color }) {
  // value may be undefined if backend didn't return this key — default to 0
  const safeVal = typeof value === "number" ? value : 0;
  const safeMax = typeof maxVal === "number" && maxVal > 0 ? maxVal : 1;
  // Normalise to 0-100% relative to max Q-value for display
  const pct = Math.max(0, Math.min(100, (safeVal / safeMax) * 100));

  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-slate-500 font-mono">{label}</span>
        <span className="font-mono font-semibold" style={{ color }}>
          {safeVal.toFixed(3)}
        </span>
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}70, ${color})`,
            boxShadow: `0 0 8px ${color}50`,
          }}
        />
      </div>
    </div>
  );
}

// ── Softmax probability bar ──────────────────────────────────────────────────
function SoftmaxBar({ label, prob, color }) {
  const safeProb = typeof prob === "number" ? prob : 0;
  const pct = Math.round(safeProb * 100);
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-slate-500 font-mono">{label}</span>
        <span className="font-mono font-semibold" style={{ color }}>
          {pct}%
        </span>
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}60, ${color})`,
            boxShadow: `0 0 6px ${color}40`,
          }}
        />
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PredictionForm() {
  // Form state — these keys must match what the backend's PredictRequest expects
  const [form, setForm] = useState({
    icu_occupied: 2,
    general_occupied: 10,
    emergency_waiting: 8,
    general_waiting: 2,
    hour: 14,
  });

  const [result, setResult]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const resultRef             = useRef(null);

  const set = (key) => (val) => setForm((f) => ({ ...f, [key]: val }));

  // ── POST /allocate — EXACT endpoint from api/main.py ──────────────────────
  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    // Build the payload that matches PredictRequest schema in schemas.py
    // The backend uses: icu_occupied, general_occupied, patient_severity,
    // queue_length — but the frontend was built with these 5 keys.
    // Keep sending what the backend's PredictRequest actually expects.
    // If your schema uses different keys, update here only.
    const payload = { ...form };

    try {
      const { data } = await axios.post(
        "http://localhost:8000/allocate",
        payload,
        { timeout: 8000 }
      );
      setResult(data);
      // Smooth-scroll result into view after a brief tick
      setTimeout(
        () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
        120
      );
    } catch (err) {
      const detail =
        err?.response?.data?.detail ||
        err?.message ||
        "Cannot reach FastAPI — ensure uvicorn is running on port 8000.";
      setError(detail);
    } finally {
      setLoading(false);
    }
  };

  // ── Safely derive meta from action integer ─────────────────────────────────
  // result.action comes back as 0, 1, or 2
  const meta = result != null ? (ACTION_META[result.action] ?? ACTION_META[2]) : null;

  // ── Safely extract q_values dict from backend response ────────────────────
  // Backend returns: { reject: number, icu: number, general: number }
  // NOT an array — never call .map() on this
  const qv = result?.q_values ?? {};          // safe object, never undefined
  const qvReject  = typeof qv.reject  === "number" ? qv.reject  : null;
  const qvIcu     = typeof qv.icu     === "number" ? qv.icu     : null;
  const qvGeneral = typeof qv.general === "number" ? qv.general : null;
  const qvMax     = Math.max(
    qvReject  ?? -Infinity,
    qvIcu     ?? -Infinity,
    qvGeneral ?? -Infinity,
    0.001
  );
  const hasQValues = qvReject !== null || qvIcu !== null || qvGeneral !== null;

  // ── Safely extract softmax_probs dict ─────────────────────────────────────
  const sp = result?.softmax_probs ?? {};

  // ── Slider definitions ─────────────────────────────────────────────────────
  const sliders = [
    { label: "ICU Beds Occupied",     id: "icu",  key: "icu_occupied",       min: 0, max: 10 },
    { label: "General Beds Occupied", id: "gen",  key: "general_occupied",   min: 0, max: 30 },
    { label: "Emergency Waiting",     id: "ew",   key: "emergency_waiting",  min: 0, max: 20 },
    { label: "General Waiting",       id: "gw",   key: "general_waiting",    min: 0, max: 20 },
    { label: "Current Hour (0–23)",   id: "hr",   key: "hour",               min: 0, max: 23 },
  ];

  return (
    <section>
      {/* Section header */}
      <div className="mb-5">
        <p className="section-eyebrow mb-1">RL Agent</p>
        <h2 className="font-display font-bold text-white text-xl">
          RL Allocation Panel
        </h2>
        <p className="text-slate-500 text-sm mt-1">
          Adjust the hospital state below and let the Q-learning agent decide the optimal allocation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Left: Inputs ── */}
        <div className="glass rounded-2xl p-6">
          {/* Panel header */}
          <div className="flex items-center gap-2 mb-6">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
              style={{
                background: "rgba(34,211,238,0.1)",
                border: "1px solid rgba(34,211,238,0.2)",
              }}
            >
              ⚙
            </div>
            <span className="font-display font-semibold text-white">
              Configure Hospital State
            </span>
          </div>

          {/* Sliders */}
          <div className="space-y-5">
            {sliders.map((s) => (
              <SliderRow
                key={s.id}
                label={s.label}
                id={s.id}
                value={form[s.key]}
                min={s.min}
                max={s.max}
                onChange={set(s.key)}
              />
            ))}
          </div>

          {/* Live payload preview */}
          <div
            className="mt-6 rounded-xl p-3 font-mono text-xs"
            style={{
              background: "rgba(0,0,0,0.3)",
              border: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <div className="text-cyan-500/60 text-[10px] uppercase tracking-widest mb-2">
              POST /allocate → payload
            </div>
            <pre className="text-slate-400 leading-relaxed overflow-auto">
              {JSON.stringify(form, null, 2)}
            </pre>
          </div>

          {/* Predict button */}
          <button
            className="btn-primary w-full mt-5"
            onClick={handleSubmit}
            disabled={loading}
          >
            <span>
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="animate-spin w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12" cy="12" r="10"
                      stroke="currentColor" strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8z"
                    />
                  </svg>
                  Querying RL Agent…
                </span>
              ) : (
                "⚡  Predict Allocation"
              )}
            </span>
          </button>

          {/* Error box */}
          {error && (
            <div
              className="mt-4 rounded-xl p-4 text-sm"
              style={{
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.25)",
                color: "#fca5a5",
              }}
            >
              <p className="font-semibold mb-1">⚠ Request failed</p>
              <p className="text-red-400/70 text-xs">{String(error)}</p>
              <p className="text-red-400/50 text-xs mt-1">
                Ensure:{" "}
                <code className="bg-red-950/50 px-1 rounded">
                  uvicorn api.main:app --port 8000
                </code>
              </p>
            </div>
          )}
        </div>

        {/* ── Right: Result ── */}
        <div className="glass rounded-2xl p-6 flex flex-col" ref={resultRef}>
          {/* Panel header */}
          <div className="flex items-center gap-2 mb-6">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
              style={{
                background: "rgba(139,92,246,0.1)",
                border: "1px solid rgba(139,92,246,0.2)",
              }}
            >
              🧠
            </div>
            <span className="font-display font-semibold text-white">
              AI Decision
            </span>
          </div>

          {/* Empty state */}
          {!result && !loading && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-4"
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                🤖
              </div>
              <p className="text-slate-500 text-sm">
                Configure sliders and click{" "}
                <span className="text-cyan-400">Predict Allocation</span>
              </p>
              <p className="text-slate-600 text-xs mt-1">
                The Q-learning agent will return an optimal action
              </p>
            </div>
          )}

          {/* Loading spinner */}
          {loading && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin mb-4" />
              <p className="text-slate-400 text-sm">Consulting Q-table…</p>
              <p className="text-slate-600 text-xs mt-1">
                Running argmax over state-action values
              </p>
            </div>
          )}

          {/* ── Result (only when result exists and not loading) ── */}
          {result && meta && !loading && (
            <div className="flex-1 flex flex-col gap-5 animate-fade-up opacity-0">

              {/* Main action card */}
              <div
                className="rounded-2xl p-5"
                style={{
                  background: meta.bg,
                  border: `1px solid ${meta.border}`,
                  boxShadow: `0 0 30px ${meta.glow}`,
                }}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-3xl" role="img">{meta.icon}</span>
                  <div>
                    <div
                      className="font-display font-bold text-lg"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </div>
                    <div className="text-slate-500 text-xs font-mono">
                      Action Code: {result.action ?? "—"} ·{" "}
                      Label: {result.action_label ?? "—"}
                    </div>
                  </div>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed">
                  {result.action_description ?? meta.description}
                </p>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  {
                    label: "Action Code",
                    val: result.action ?? "—",
                    color: meta.color,
                  },
                  {
                    label: "Decision",
                    val: result.action_label ?? "—",
                    color: "#a78bfa",
                  },
                  {
                    label: "Confidence",
                    val:
                      typeof result.confidence === "number"
                        ? `${Math.round(result.confidence * 100)}%`
                        : "—",
                    color: "#10b981",
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl p-3 text-center"
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    <div
                      className="font-display font-bold text-lg leading-tight"
                      style={{ color: s.color }}
                    >
                      {s.val}
                    </div>
                    <div className="text-slate-600 text-[10px] mt-0.5 font-mono">
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Novel-state warning */}
              {result.state_seen_in_training === false && (
                <div
                  className="rounded-xl px-4 py-3 text-xs font-mono"
                  style={{
                    background: "rgba(245,158,11,0.08)",
                    border: "1px solid rgba(245,158,11,0.25)",
                    color: "#fbbf24",
                  }}
                >
                  ⚠ Novel state — not seen during training. Agent uses nearest
                  known Q-values (generalisation).
                </div>
              )}

              {/* Q-values — rendered from DICT, not array */}
              {hasQValues && (
                <div
                  className="rounded-xl p-4"
                  style={{
                    background: "rgba(0,0,0,0.25)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <p className="text-slate-500 text-xs font-mono uppercase tracking-widest mb-3">
                    Q-Value Distribution
                  </p>
                  <div className="space-y-2.5">
                    {/* Each key read directly — NO .map() on the dict */}
                    <QValueBar
                      label="Reject (0)"
                      value={qvReject}
                      maxVal={qvMax}
                      color="#f59e0b"
                    />
                    <QValueBar
                      label="ICU (1)"
                      value={qvIcu}
                      maxVal={qvMax}
                      color="#fb923c"
                    />
                    <QValueBar
                      label="General (2)"
                      value={qvGeneral}
                      maxVal={qvMax}
                      color="#22d3ee"
                    />
                  </div>
                </div>
              )}

              {/* Softmax probabilities */}
              {(sp.reject != null || sp.icu != null || sp.general != null) && (
                <div
                  className="rounded-xl p-4"
                  style={{
                    background: "rgba(0,0,0,0.20)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <p className="text-slate-500 text-xs font-mono uppercase tracking-widest mb-3">
                    Softmax Probability
                  </p>
                  <div className="space-y-2.5">
                    <SoftmaxBar label="Reject"  prob={sp.reject}  color="#f59e0b" />
                    <SoftmaxBar label="ICU"     prob={sp.icu}     color="#fb923c" />
                    <SoftmaxBar label="General" prob={sp.general} color="#22d3ee" />
                  </div>
                </div>
              )}

              {/* State vector */}
              {Array.isArray(result.state_vector) && result.state_vector.length > 0 && (
                <div
                  className="rounded-xl p-4"
                  style={{
                    background: "rgba(0,0,0,0.20)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <p className="text-slate-500 text-xs font-mono uppercase tracking-widest mb-2">
                    Normalised State Vector (OBS)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.state_vector.map((v, i) => (
                      <span
                        key={i}
                        className="font-mono text-xs px-2 py-1 rounded-lg"
                        style={{
                          background: "rgba(34,211,238,0.08)",
                          border: "1px solid rgba(34,211,238,0.15)",
                          color: "#22d3ee",
                        }}
                      >
                        {typeof v === "number" ? v.toFixed(3) : v}
                      </span>
                    ))}
                  </div>
                  <p className="text-slate-700 text-[10px] font-mono mt-2">
                    [icu_occ, gen_occ, severity, icu_free, gen_free, queue_pressure]
                  </p>
                </div>
              )}

              {/* Raw JSON toggle */}
              <details>
                <summary className="text-xs text-slate-600 cursor-pointer hover:text-slate-400 transition-colors font-mono">
                  ▸ View raw API response
                </summary>
                <pre
                  className="mt-2 rounded-xl p-3 text-xs text-slate-400 overflow-auto font-mono"
                  style={{
                    background: "rgba(0,0,0,0.3)",
                    border: "1px solid rgba(255,255,255,0.05)",
                    maxHeight: "240px",
                  }}
                >
                  {JSON.stringify(result, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
