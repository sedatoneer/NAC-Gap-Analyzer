import { Monitor, AlertTriangle, ShieldAlert, Zap } from "lucide-react";
import type { Device, SimulationResult } from "../types";

interface Props {
  devices: Device[];
  simulationResult?: SimulationResult | null;
}

function riskScore(devices: Device[]): number {
  if (!devices.length) return 0;
  const weights: Record<string, number> = {
    rogue: 100,
    suspicious: 70,
    unverified: 35,
    unknown: 50,
    trusted: 0,
  };
  const total = devices.reduce((sum, d) => sum + (weights[d.risk_level || "unknown"] || 50), 0);
  return Math.round(total / devices.length);
}

function riskColor(score: number): { text: string; bg: string } {
  if (score >= 70) return { text: "#ef4444", bg: "rgba(239,68,68,0.12)" };
  if (score >= 40) return { text: "#f59e0b", bg: "rgba(245,158,11,0.12)" };
  return { text: "#22c55e", bg: "rgba(34,197,94,0.12)" };
}

function riskLabel(score: number): string {
  if (score >= 70) return "CRITICAL";
  if (score >= 40) return "HIGH";
  if (score >= 20) return "MEDIUM";
  return "LOW";
}

export default function StatsBar({ devices, simulationResult }: Props) {
  const unknownSuspicious = devices.filter(
    (d) => d.risk_level === "unknown" || d.risk_level === "suspicious" || d.risk_level === "rogue"
  ).length;

  const score = riskScore(devices);
  const colors = riskColor(score);
  const nacScore = simulationResult?.nac_value_score ?? null;
  const nacColor = nacScore !== null
    ? nacScore >= 60 ? "#22c55e" : nacScore >= 30 ? "#f59e0b" : "#ef4444"
    : "#6b7280";

  const stats = [
    {
      label: "Total Devices",
      value: devices.length,
      sub: "discovered on network",
      color: "#3b82f6",
      bg: "rgba(59,130,246,0.1)",
      border: "rgba(59,130,246,0.25)",
      Icon: Monitor,
    },
    {
      label: "Unknown / Suspicious",
      value: unknownSuspicious,
      sub: `${Math.round((unknownSuspicious / Math.max(devices.length, 1)) * 100)}% of total`,
      color: "#f97316",
      bg: "rgba(249,115,22,0.1)",
      border: "rgba(249,115,22,0.25)",
      Icon: AlertTriangle,
    },
    {
      label: "Overall Risk Score",
      value: `${score}/100`,
      sub: riskLabel(score),
      color: colors.text,
      bg: colors.bg,
      border: colors.text + "40",
      Icon: ShieldAlert,
    },
    {
      label: "NAC Value Score",
      value: nacScore !== null ? `${nacScore}/100` : "—",
      sub: nacScore !== null ? "Run simulation to update" : "Apply simulation first",
      color: nacColor,
      bg: nacColor + "18",
      border: nacColor + "40",
      Icon: Zap,
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map(({ label, value, sub, color, bg, border, Icon }) => (
        <div
          key={label}
          className="rounded-xl p-4 border flex items-start gap-3 transition-all duration-200"
          style={{ backgroundColor: bg, borderColor: border }}
        >
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{ backgroundColor: color + "25" }}
          >
            <Icon className="w-5 h-5" style={{ color }} />
          </div>
          <div className="min-w-0">
            <p className="text-[#64748b] text-xs font-medium truncate">{label}</p>
            <p className="text-white text-xl font-black leading-tight" style={{ color }}>
              {value}
            </p>
            <p className="text-[#475569] text-xs truncate">{sub}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
