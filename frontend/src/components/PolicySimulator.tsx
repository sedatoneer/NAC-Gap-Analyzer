import { useState, useEffect, useCallback } from "react";
import { Shield, ShieldOff, ShieldAlert, HelpCircle, Zap } from "lucide-react";
import type { Device, SimulationResult } from "../types";
import { runSimulation } from "../lib/api";

interface Props {
  devices: Device[];
  onSimulationResult?: (result: SimulationResult) => void;
}

interface LocalCounts {
  allowed: number;
  blocked: number;
  quarantined: number;
  unknown: number;
}

function calculateLocal(devices: Device[], policyLevel: number): LocalCounts {
  let allowed = 0, blocked = 0, quarantined = 0, unknown = 0;
  for (const d of devices) {
    const risk = d.risk_level || "unknown";
    if (policyLevel <= 30) {
      if (risk === "rogue") blocked++;
      else if (risk === "unknown") unknown++;
      else allowed++;
    } else if (policyLevel <= 60) {
      if (risk === "rogue") blocked++;
      else if (risk === "suspicious" || risk === "unverified") quarantined++;
      else if (risk === "unknown") unknown++;
      else allowed++;
    } else {
      if (risk === "trusted") allowed++;
      else if (risk === "rogue") blocked++;
      else if (risk === "suspicious" || risk === "unverified") quarantined++;
      else unknown++;
    }
  }
  return { allowed, blocked, quarantined, unknown };
}

function calculateNacScore(devices: Device[], policyLevel: number, counts: LocalCounts): number {
  if (!devices.length) return 0;
  const total = devices.length;
  const highRisk = devices.filter((d) => d.risk_level === "rogue" || d.risk_level === "suspicious").length;
  const controlled = counts.blocked + counts.quarantined;
  const threatRatio = highRisk / total;
  const controlEff = controlled / Math.max(highRisk, 1);
  const pf = policyLevel / 100;
  return Math.min(Math.max(Math.round(threatRatio * 40 + controlEff * pf * 40 + pf * 20), 0), 100);
}

const STAT_CARDS = [
  { key: "allowed" as const, label: "ALLOWED", color: "#22c55e", bg: "rgba(34,197,94,0.1)", border: "rgba(34,197,94,0.3)", Icon: Shield },
  { key: "blocked" as const, label: "BLOCKED", color: "#ef4444", bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.3)", Icon: ShieldOff },
  { key: "quarantined" as const, label: "QUARANTINED", color: "#f59e0b", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.3)", Icon: ShieldAlert },
  { key: "unknown" as const, label: "UNKNOWN", color: "#6b7280", bg: "rgba(107,114,128,0.1)", border: "rgba(107,114,128,0.3)", Icon: HelpCircle },
];

export default function PolicySimulator({ devices, onSimulationResult }: Props) {
  const [policyLevel, setPolicyLevel] = useState(50);
  const [counts, setCounts] = useState<LocalCounts>({ allowed: 0, blocked: 0, quarantined: 0, unknown: 0 });
  const [nacScore, setNacScore] = useState(0);
  const [isApplying, setIsApplying] = useState(false);
  const [appliedLevel, setAppliedLevel] = useState<number | null>(null);
  const [prevCounts, setPrevCounts] = useState<LocalCounts | null>(null);

  useEffect(() => {
    const newCounts = calculateLocal(devices, policyLevel);
    const newScore = calculateNacScore(devices, policyLevel, newCounts);
    setPrevCounts(counts);
    setCounts(newCounts);
    setNacScore(newScore);
  }, [devices, policyLevel]);

  const handleApply = useCallback(async () => {
    if (!devices.length) return;
    setIsApplying(true);
    try {
      const result = await runSimulation({ devices, policy_level: policyLevel });
      setAppliedLevel(policyLevel);
      onSimulationResult?.(result);
    } catch (err) {
      console.error("Simulation failed", err);
    } finally {
      setIsApplying(false);
    }
  }, [devices, policyLevel, onSimulationResult]);

  const policyLabel =
    policyLevel <= 30 ? "LENIENT" : policyLevel <= 60 ? "MODERATE" : "STRICT";
  const policyDesc =
    policyLevel <= 30
      ? "Blocks only confirmed rogue devices. Unverified & suspicious allowed."
      : policyLevel <= 60
      ? "Blocks rogue. Quarantines suspicious & unverified devices."
      : "Only explicitly trusted devices allowed. All others blocked or quarantined.";

  const scoreColor =
    nacScore >= 70 ? "#22c55e" : nacScore >= 40 ? "#f59e0b" : "#ef4444";

  const circumference = 2 * Math.PI * 42;
  const dashOffset = circumference - (nacScore / 100) * circumference;

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Zap className="w-5 h-5 text-blue-400" />
        <h2 className="text-white font-bold text-base">NAC Policy Simulator</h2>
      </div>

      {/* Slider section */}
      <div className="bg-[#111827] rounded-xl p-4 border border-[#1e2a3a]">
        <div className="flex justify-between items-center mb-3">
          <span className="text-[#94a3b8] text-xs uppercase tracking-wider">Enforcement Level</span>
          <span
            className="text-sm font-bold px-3 py-0.5 rounded-full"
            style={{
              color: policyLevel <= 30 ? "#22c55e" : policyLevel <= 60 ? "#f59e0b" : "#ef4444",
              backgroundColor:
                policyLevel <= 30
                  ? "rgba(34,197,94,0.15)"
                  : policyLevel <= 60
                  ? "rgba(245,158,11,0.15)"
                  : "rgba(239,68,68,0.15)",
            }}
          >
            {policyLabel}
          </span>
        </div>

        {/* Zone labels */}
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-green-500/70 font-medium">LENIENT</span>
          <span className="text-amber-500/70 font-medium">MODERATE</span>
          <span className="text-red-500/70 font-medium">STRICT</span>
        </div>

        {/* Track with gradient */}
        <div className="relative mb-4">
          <div className="h-2 rounded-full w-full" style={{
            background: "linear-gradient(to right, #22c55e 0%, #22c55e 30%, #f59e0b 30%, #f59e0b 60%, #ef4444 60%, #ef4444 100%)",
            opacity: 0.35,
          }} />
          {/* Zone dividers */}
          <div className="absolute top-0 h-2 flex w-full pointer-events-none">
            <div className="w-[30%] border-r border-[#374151]" />
            <div className="w-[30%] border-r border-[#374151]" />
            <div className="w-[40%]" />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={policyLevel}
            onChange={(e) => setPolicyLevel(Number(e.target.value))}
            className="absolute top-0 w-full h-2 opacity-0 cursor-pointer"
            style={{ margin: 0 }}
          />
          {/* Thumb indicator */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-lg transition-all duration-75"
            style={{
              left: `calc(${policyLevel}% - 10px)`,
              backgroundColor: policyLevel <= 30 ? "#22c55e" : policyLevel <= 60 ? "#f59e0b" : "#ef4444",
              boxShadow: `0 0 10px ${policyLevel <= 30 ? "#22c55e" : policyLevel <= 60 ? "#f59e0b" : "#ef4444"}`,
            }}
          />
        </div>

        <p className="text-[#64748b] text-xs leading-relaxed">{policyDesc}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-2">
        {STAT_CARDS.map(({ key, label, color, bg, border, Icon }) => {
          const count = counts[key];
          const prev = prevCounts?.[key] ?? count;
          const changed = count !== prev;
          return (
            <div
              key={key}
              className="rounded-xl p-3 border transition-all duration-300"
              style={{ backgroundColor: bg, borderColor: border }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold" style={{ color }}>{label}</span>
                <Icon className="w-3.5 h-3.5 opacity-60" style={{ color }} />
              </div>
              <div
                className="text-3xl font-black transition-all duration-300"
                style={{
                  color,
                  textShadow: changed ? `0 0 20px ${color}` : "none",
                }}
              >
                {count}
              </div>
              <div className="text-[10px] mt-1" style={{ color: color + "99" }}>
                {Math.round((count / Math.max(devices.length, 1)) * 100)}% of network
              </div>
            </div>
          );
        })}
      </div>

      {/* NAC Value Score gauge */}
      <div className="bg-[#111827] rounded-xl p-4 border border-[#1e2a3a] flex items-center gap-4">
        <div className="relative flex-shrink-0">
          <svg width="100" height="100" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#1e2a3a" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={scoreColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 50 50)"
              style={{ transition: "stroke-dashoffset 0.4s ease, stroke 0.3s ease" }}
            />
            <circle cx="50" cy="50" r="42" fill="none" stroke={scoreColor} strokeWidth="8" strokeOpacity="0.15"
              strokeDasharray={`${circumference * 0.03} ${circumference * 0.97}`}
              strokeDashoffset={dashOffset - circumference * 0.015}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black" style={{ color: scoreColor }}>{nacScore}</span>
            <span className="text-[9px] text-[#64748b] font-medium">/ 100</span>
          </div>
        </div>
        <div className="flex-1">
          <p className="text-white font-bold text-sm mb-1">NAC Value Score</p>
          <p className="text-[#64748b] text-xs leading-relaxed">
            Measures how much business value a NAC deployment would add based on threat density and enforcement level.
          </p>
          {nacScore >= 60 && (
            <p className="text-green-400 text-xs mt-2 font-medium">
              ✓ High NAC deployment ROI
            </p>
          )}
          {nacScore < 30 && (
            <p className="text-amber-400 text-xs mt-2 font-medium">
              ↑ Increase policy level for more protection
            </p>
          )}
        </div>
      </div>

      {/* Apply button */}
      <button
        onClick={handleApply}
        disabled={isApplying || devices.length === 0}
        className="w-full py-3 rounded-xl font-bold text-sm relative overflow-hidden transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          background: isApplying
            ? "#374151"
            : "linear-gradient(135deg, #3b82f6, #1d4ed8)",
          color: "white",
          boxShadow: isApplying ? "none" : "0 4px 20px rgba(59,130,246,0.4)",
        }}
      >
        {isApplying ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Simulating...
          </span>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <Zap className="w-4 h-4" />
            Apply Simulation (Level {policyLevel})
          </span>
        )}
        {!isApplying && (
          <div className="absolute inset-0 bg-white/10 opacity-0 hover:opacity-100 transition-opacity duration-150 rounded-xl" />
        )}
      </button>

      {appliedLevel !== null && (
        <p className="text-[#64748b] text-xs text-center">
          Last applied at level <span className="text-blue-400 font-semibold">{appliedLevel}</span>
        </p>
      )}
    </div>
  );
}
