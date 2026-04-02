import { useState, useEffect, useCallback } from "react";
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

function calculateLocal(devices: Device[], level: number): LocalCounts {
  let allowed = 0, blocked = 0, quarantined = 0, unknown = 0;
  for (const d of devices) {
    const risk = d.risk_level || "unknown";
    if (level <= 30) {
      if (risk === "rogue") blocked++;
      else if (risk === "unknown") unknown++;
      else allowed++;
    } else if (level <= 60) {
      if (risk === "rogue") blocked++;
      else if (risk === "suspicious" || risk === "unverified") quarantined++;
      else if (risk === "unknown") unknown++;
      else allowed++;
    } else {
      if (risk === "trusted") allowed++;
      else if (risk === "rogue") blocked++;
      else quarantined++;
    }
  }
  return { allowed, blocked, quarantined, unknown };
}

function calcNacScore(devices: Device[], level: number, counts: LocalCounts): number {
  if (!devices.length) return 0;
  const total = devices.length;
  const highRisk = devices.filter((d) => d.risk_level === "rogue" || d.risk_level === "suspicious").length;
  const controlled = counts.blocked + counts.quarantined;
  const controlEff = controlled / Math.max(highRisk, 1);
  const pf = level / 100;
  return Math.min(Math.max(Math.round((highRisk / total) * 40 + controlEff * pf * 40 + pf * 20), 0), 100);
}

const CARDS = [
  { key: "allowed"    as const, label: "Allowed",     color: "var(--ok-text)",      bg: "var(--ok-bg)",      border: "var(--ok-border)" },
  { key: "blocked"    as const, label: "Blocked",     color: "var(--alert-text)",   bg: "var(--alert-bg)",   border: "var(--alert-border)" },
  { key: "quarantined"as const, label: "Quarantined", color: "var(--warn-text)",    bg: "var(--warn-bg)",    border: "var(--warn-border)" },
  { key: "unknown"    as const, label: "Unknown",     color: "var(--neutral-text)", bg: "var(--neutral-bg)", border: "var(--neutral-border)" },
];

export default function PolicySimulator({ devices, onSimulationResult }: Props) {
  const [level, setLevel] = useState(50);
  const [counts, setCounts] = useState<LocalCounts>({ allowed: 0, blocked: 0, quarantined: 0, unknown: 0 });
  const [nacScore, setNacScore] = useState(0);
  const [isApplying, setIsApplying] = useState(false);
  const [appliedLevel, setAppliedLevel] = useState<number | null>(null);

  useEffect(() => {
    const c = calculateLocal(devices, level);
    setCounts(c);
    setNacScore(calcNacScore(devices, level, c));
  }, [devices, level]);

  const handleApply = useCallback(async () => {
    if (!devices.length) return;
    setIsApplying(true);
    try {
      const result = await runSimulation({ devices, policy_level: level });
      setAppliedLevel(level);
      onSimulationResult?.(result);
    } catch (err) {
      console.error("Simulation failed", err);
    } finally {
      setIsApplying(false);
    }
  }, [devices, level, onSimulationResult]);

  const zone = level <= 30 ? "Lenient" : level <= 60 ? "Moderate" : "Strict";
  const zoneDesc =
    level <= 30 ? "Blocks confirmed rogue only. All other devices pass."
    : level <= 60 ? "Blocks rogue. Quarantines suspicious and unverified devices."
    : "Only trusted devices are allowed. All others quarantined or blocked.";

  const scoreColor = nacScore >= 70 ? "var(--ok-text)" : nacScore >= 40 ? "var(--warn-text)" : "var(--alert-text)";
  const circumference = 2 * Math.PI * 36;

  const sectionLabel: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, color: "var(--text-muted)",
    textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8, display: "block",
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <div>
        <p style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginBottom: 2 }}>
          NAC Policy Simulator
        </p>
        <p style={{ fontSize: 11, color: "var(--text-muted)" }}>
          Adjust enforcement level to simulate NAC behavior
        </p>
      </div>

      <div style={{ borderTop: "1px solid var(--border-muted)", paddingTop: 14 }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
          <span style={sectionLabel}>Enforcement level</span>
          <span className="rounded px-2 py-0.5 text-xs font-semibold"
            style={{
              color: level <= 30 ? "var(--ok-text)" : level <= 60 ? "var(--warn-text)" : "var(--alert-text)",
              background: level <= 30 ? "var(--ok-bg)" : level <= 60 ? "var(--warn-bg)" : "var(--alert-bg)",
              border: `1px solid ${level <= 30 ? "var(--ok-border)" : level <= 60 ? "var(--warn-border)" : "var(--alert-border)"}`,
            }}>
            {zone}
          </span>
        </div>

        <div className="flex justify-between text-xs mb-1" style={{ color: "var(--text-muted)" }}>
          <span>Lenient</span>
          <span>Moderate</span>
          <span>Strict</span>
        </div>

        <div className="relative h-5 flex items-center" style={{ marginBottom: 8 }}>
          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-0)", border: "1px solid var(--border)" }}>
            <div className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${level}%`,
                background: level <= 30 ? "var(--ok-text)" : level <= 60 ? "var(--warn-text)" : "var(--alert-text)",
              }} />
          </div>
          <input type="range" min={0} max={100} value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            className="absolute inset-0 w-full opacity-0 cursor-pointer" />
          <div className="absolute w-3 h-3 rounded-full border-2 pointer-events-none transition-all duration-75"
            style={{
              left: `calc(${level}% - 6px)`,
              background: "var(--bg-1)",
              borderColor: level <= 30 ? "var(--ok-text)" : level <= 60 ? "var(--warn-text)" : "var(--alert-text)",
            }} />
        </div>

        <p style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.5 }}>{zoneDesc}</p>
      </div>

      <div style={{ borderTop: "1px solid var(--border-muted)", paddingTop: 14 }}>
        <span style={sectionLabel}>Projected outcome</span>
        <div className="grid grid-cols-2 gap-2">
          {CARDS.map(({ key, label, color, bg, border }) => (
            <div key={key} className="rounded px-3 py-2.5"
              style={{ background: bg, border: `1px solid ${border}` }}>
              <p style={{ fontSize: 10, fontWeight: 600, color, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 3 }}>
                {label}
              </p>
              <p style={{ fontSize: 22, fontWeight: 700, color, letterSpacing: "-0.03em", lineHeight: 1 }}>
                {counts[key]}
              </p>
              <p style={{ fontSize: 10, color, opacity: 0.6, marginTop: 1 }}>
                {Math.round((counts[key] / Math.max(devices.length, 1)) * 100)}%
              </p>
            </div>
          ))}
        </div>
      </div>

      <div style={{ borderTop: "1px solid var(--border-muted)", paddingTop: 14 }}>
        <span style={sectionLabel}>NAC value score</span>
        <div className="flex items-center gap-4">
          <div className="relative flex-shrink-0">
            <svg width="86" height="86" viewBox="0 0 86 86">
              <circle cx="43" cy="43" r="36" fill="none" stroke="var(--bg-0)" strokeWidth="6" />
              <circle cx="43" cy="43" r="36" fill="none"
                stroke={scoreColor} strokeWidth="6" strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - (nacScore / 100) * circumference}
                transform="rotate(-90 43 43)"
                style={{ transition: "stroke-dashoffset 0.35s ease, stroke 0.25s ease" }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span style={{ fontSize: 20, fontWeight: 700, color: scoreColor, lineHeight: 1 }}>{nacScore}</span>
              <span style={{ fontSize: 9, color: "var(--text-muted)" }}>/100</span>
            </div>
          </div>
          <div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Quantifies the security improvement a NAC deployment would provide at this enforcement level.
            </p>
            {nacScore >= 60 && (
              <p style={{ fontSize: 11, color: "var(--ok-text)", marginTop: 6, fontWeight: 500 }}>
                Strong ROI for NAC deployment.
              </p>
            )}
            {nacScore > 0 && nacScore < 30 && (
              <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
                Increase enforcement level to improve score.
              </p>
            )}
          </div>
        </div>
      </div>

      <div style={{ marginTop: "auto", paddingTop: 8 }}>
        <button onClick={handleApply} disabled={isApplying || devices.length === 0}
          className="w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2"
          style={{
            background: isApplying || !devices.length ? "var(--bg-2)" : "var(--accent)",
            color: isApplying || !devices.length ? "var(--text-muted)" : "#fff",
            border: "1px solid transparent",
            cursor: isApplying || !devices.length ? "not-allowed" : "pointer",
          }}>
          {isApplying ? (
            <>
              <span className="w-3.5 h-3.5 rounded-full border border-current border-t-transparent animate-spin" />
              Running simulation...
            </>
          ) : `Apply Simulation — Level ${level}`}
        </button>

        {appliedLevel !== null && (
          <p style={{ fontSize: 11, color: "var(--text-muted)", textAlign: "center", marginTop: 6 }}>
            Last applied at level{" "}
            <span style={{ color: "var(--text-secondary)", fontFamily: "monospace" }}>{appliedLevel}</span>
          </p>
        )}
      </div>
    </div>
  );
}
