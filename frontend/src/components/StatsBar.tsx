import type { Device, SimulationResult } from "../types";

interface Props {
  devices: Device[];
  simulationResult?: SimulationResult | null;
}

function riskScore(devices: Device[]): number {
  if (!devices.length) return 0;
  const weights: Record<string, number> = { rogue: 100, suspicious: 70, unverified: 35, unknown: 50, trusted: 0 };
  return Math.round(devices.reduce((sum, d) => sum + (weights[d.risk_level || "unknown"] || 50), 0) / devices.length);
}

function riskLabel(score: number) {
  if (score >= 70) return { label: "CRITICAL", color: "var(--alert-text)", bg: "var(--alert-bg)", border: "var(--alert-border)" };
  if (score >= 40) return { label: "HIGH",     color: "var(--warn-text)",  bg: "var(--warn-bg)",  border: "var(--warn-border)" };
  if (score >= 20) return { label: "MEDIUM",   color: "var(--info-text)",  bg: "var(--info-bg)",  border: "var(--info-border)" };
  return             { label: "LOW",      color: "var(--ok-text)",    bg: "var(--ok-bg)",    border: "var(--ok-border)" };
}

export default function StatsBar({ devices, simulationResult }: Props) {
  const unknownSuspicious = devices.filter(
    (d) => d.risk_level === "unknown" || d.risk_level === "suspicious" || d.risk_level === "rogue"
  ).length;

  const score = riskScore(devices);
  const risk = riskLabel(score);
  const nacScore = simulationResult?.nac_value_score ?? null;

  const cards = [
    {
      label: "Devices Discovered",
      value: devices.length,
      sub: "hosts on network",
      valueColor: "var(--text-primary)",
    },
    {
      label: "Unverified / Suspicious",
      value: unknownSuspicious,
      sub: `${Math.round((unknownSuspicious / Math.max(devices.length, 1)) * 100)}% of total`,
      valueColor: unknownSuspicious > 0 ? "var(--warn-text)" : "var(--ok-text)",
    },
    {
      label: "Network Risk Score",
      value: `${score}`,
      sub: risk.label,
      valueColor: risk.color,
      badge: { label: risk.label, color: risk.color, bg: risk.bg, border: risk.border },
    },
    {
      label: "NAC Value Score",
      value: nacScore !== null ? `${nacScore}` : "—",
      sub: nacScore !== null ? "Run simulation to refresh" : "Apply simulation first",
      valueColor: nacScore !== null
        ? nacScore >= 60 ? "var(--ok-text)" : nacScore >= 30 ? "var(--warn-text)" : "var(--alert-text)"
        : "var(--text-muted)",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {cards.map(({ label, value, sub, valueColor, badge }) => (
        <div key={label} className="rounded px-4 py-3"
          style={{ background: "var(--bg-1)", border: "1px solid var(--border)" }}>
          <p style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 6 }}>
            {label}
          </p>
          <div className="flex items-baseline gap-2">
            <span style={{ fontSize: 26, fontWeight: 700, color: valueColor, letterSpacing: "-0.03em", lineHeight: 1 }}>
              {value}
            </span>
            {badge && (
              <span className="text-xs font-semibold rounded px-1.5 py-0.5"
                style={{ color: badge.color, background: badge.bg, border: `1px solid ${badge.border}` }}>
                {badge.label}
              </span>
            )}
          </div>
          <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{sub}</p>
        </div>
      ))}
    </div>
  );
}
