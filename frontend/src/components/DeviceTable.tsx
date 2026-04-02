import { useState } from "react";
import { ChevronUp, ChevronDown, Monitor, Server, Printer, Camera, Phone, Cpu, Smartphone, Network, HelpCircle } from "lucide-react";
import type { Device } from "../types";

interface Props {
  devices: Device[];
  onSelectDevice?: (device: Device | null) => void;
  selectedDevice?: Device | null;
}

type RiskFilter = "all" | "trusted" | "unverified" | "suspicious" | "rogue";
type SortKey = keyof Device | "port_count";
type SortDir = "asc" | "desc";

const RISK: Record<string, { label: string; color: string; bg: string; border: string; dot: string }> = {
  trusted:    { label: "trusted",     color: "var(--ok-text)",      bg: "var(--ok-bg)",      border: "var(--ok-border)",      dot: "var(--ok-text)" },
  unverified: { label: "unverified",  color: "var(--warn-text)",    bg: "var(--warn-bg)",    border: "var(--warn-border)",    dot: "var(--warn-text)" },
  suspicious: { label: "suspicious",  color: "var(--info-text)",    bg: "var(--info-bg)",    border: "var(--info-border)",    dot: "var(--info-text)" },
  rogue:      { label: "rogue",       color: "var(--alert-text)",   bg: "var(--alert-bg)",   border: "var(--alert-border)",   dot: "var(--alert-text)" },
  unknown:    { label: "unknown",     color: "var(--neutral-text)", bg: "var(--neutral-bg)", border: "var(--neutral-border)", dot: "var(--neutral-text)" },
};

const FILTER_TABS: { key: RiskFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "trusted", label: "Trusted" },
  { key: "unverified", label: "Unverified" },
  { key: "suspicious", label: "Suspicious" },
  { key: "rogue", label: "Rogue" },
];

function DeviceIcon({ type }: { type: string }) {
  const cls = "w-3.5 h-3.5 flex-shrink-0";
  switch (type) {
    case "workstation":            return <Monitor className={cls} />;
    case "server":                 return <Server className={cls} />;
    case "printer":                return <Printer className={cls} />;
    case "ip_camera":              return <Camera className={cls} />;
    case "voip":                   return <Phone className={cls} />;
    case "iot":                    return <Cpu className={cls} />;
    case "mobile":                 return <Smartphone className={cls} />;
    case "network_infrastructure": return <Network className={cls} />;
    default:                       return <HelpCircle className={cls} />;
  }
}

export default function DeviceTable({ devices, onSelectDevice, selectedDevice }: Props) {
  const [filter, setFilter] = useState<RiskFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("ip");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filtered = devices.filter((d) => filter === "all" || d.risk_level === filter);
  const sorted = [...filtered].sort((a, b) => {
    let aVal: any = sortKey === "port_count" ? (a.open_ports?.length || 0) : a[sortKey as keyof Device] ?? "";
    let bVal: any = sortKey === "port_count" ? (b.open_ports?.length || 0) : b[sortKey as keyof Device] ?? "";
    if (typeof aVal === "string") aVal = aVal.toLowerCase();
    if (typeof bVal === "string") bVal = bVal.toLowerCase();
    return aVal < bVal ? (sortDir === "asc" ? -1 : 1) : aVal > bVal ? (sortDir === "asc" ? 1 : -1) : 0;
  });

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronUp className="w-3 h-3 opacity-20" />;
    return sortDir === "asc"
      ? <ChevronUp className="w-3 h-3" style={{ color: "var(--accent)" }} />
      : <ChevronDown className="w-3 h-3" style={{ color: "var(--accent)" }} />;
  }

  const filterCounts: Record<RiskFilter, number> = {
    all:        devices.length,
    trusted:    devices.filter((d) => d.risk_level === "trusted").length,
    unverified: devices.filter((d) => d.risk_level === "unverified").length,
    suspicious: devices.filter((d) => d.risk_level === "suspicious").length,
    rogue:      devices.filter((d) => d.risk_level === "rogue").length,
  };

  const thStyle: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, color: "var(--text-muted)",
    textTransform: "uppercase", letterSpacing: "0.05em",
    padding: "8px 12px", textAlign: "left", whiteSpace: "nowrap",
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-1 mb-2.5 flex-wrap">
        {FILTER_TABS.map(({ key, label }) => {
          const isActive = filter === key;
          const r = RISK[key];
          return (
            <button key={key} onClick={() => setFilter(key)}
              className="px-2.5 py-1 rounded text-xs font-medium"
              style={isActive && r ? {
                color: r.color, background: r.bg, border: `1px solid ${r.border}`,
              } : isActive ? {
                color: "var(--text-primary)", background: "var(--bg-2)", border: "1px solid var(--border)",
              } : {
                color: "var(--text-muted)", background: "transparent", border: "1px solid var(--border-muted)",
              }}>
              {label}
              <span style={{ marginLeft: 5, opacity: 0.6 }}>{filterCounts[key]}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto rounded" style={{ border: "1px solid var(--border)" }}>
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 z-10" style={{ background: "var(--bg-1)" }}>
            <tr style={{ borderBottom: "1px solid var(--border)" }}>
              {([
                { col: "risk_level" as SortKey, label: "Risk" },
                { col: "ip"         as SortKey, label: "IP Address" },
                { col: "hostname"   as SortKey, label: "Hostname" },
                { col: "mac"        as SortKey, label: "MAC",    hidden: "lg" },
                { col: "vendor"     as SortKey, label: "Vendor", hidden: "xl" },
                { col: "device_type"as SortKey, label: "Type" },
                { col: "port_count" as SortKey, label: "Ports" },
              ] as { col: SortKey; label: string; hidden?: string }[]).map(({ col, label, hidden }) => (
                <th key={col} style={thStyle}
                  className={hidden === "lg" ? "hidden lg:table-cell" : hidden === "xl" ? "hidden xl:table-cell" : ""}>
                  <button className="flex items-center gap-1" style={{ color: "var(--text-muted)" }}
                    onClick={() => handleSort(col)}>
                    {label} <SortIcon col={col} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((device) => {
              const risk = device.risk_level || "unknown";
              const r = RISK[risk] || RISK.unknown;
              const isSelected = selectedDevice?.ip === device.ip;
              const isExpanded = expandedRow === device.ip;

              return (
                <>
                  <tr key={device.ip}
                    style={{
                      borderBottom: "1px solid var(--border-muted)",
                      background: isSelected ? "rgba(31,111,235,0.07)" : "transparent",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => { if (!isSelected)(e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.02)"; }}
                    onMouseLeave={(e) => { if (!isSelected)(e.currentTarget as HTMLElement).style.background = "transparent"; }}
                    onClick={() => {
                      setExpandedRow(isExpanded ? null : device.ip);
                      onSelectDevice?.(isSelected ? null : device);
                    }}>
                    <td style={{ padding: "7px 12px" }}>
                      <div className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: r.dot }} />
                        <span className="text-xs font-medium rounded px-1.5 py-0.5"
                          style={{ color: r.color, background: r.bg, border: `1px solid ${r.border}` }}>
                          {r.label}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: "7px 12px" }}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "var(--text-primary)", fontWeight: 500 }}>
                        {device.ip}
                      </span>
                    </td>
                    <td style={{ padding: "7px 12px" }}>
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {device.hostname || <span style={{ color: "var(--text-muted)" }}>—</span>}
                      </span>
                    </td>
                    <td style={{ padding: "7px 12px" }} className="hidden lg:table-cell">
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: "var(--text-muted)" }}>
                        {device.mac}
                      </span>
                    </td>
                    <td style={{ padding: "7px 12px" }} className="hidden xl:table-cell">
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {device.vendor || <span style={{ color: "var(--text-muted)" }}>Unknown</span>}
                      </span>
                    </td>
                    <td style={{ padding: "7px 12px" }}>
                      <div className="flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                        <DeviceIcon type={device.device_type || "unknown"} />
                        <span style={{ fontSize: 12 }} className="hidden sm:inline">
                          {device.device_type?.replace("_", " ") || "unknown"}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: "7px 12px" }}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "var(--text-secondary)" }}>
                        {device.open_ports?.length || 0}
                      </span>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr key={`${device.ip}-exp`} style={{ borderBottom: "1px solid var(--border-muted)", background: "var(--bg-1)" }}>
                      <td colSpan={7} style={{ padding: "10px 14px" }}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div>
                            <p style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>OS Detection</p>
                            <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>{device.os_guess || "Unknown"}</p>
                          </div>
                          <div>
                            <p style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Open Ports</p>
                            <div className="flex flex-wrap gap-1">
                              {(device.open_ports || []).map((port) => (
                                <span key={port} style={{
                                  fontFamily: "'JetBrains Mono', monospace", fontSize: 11,
                                  padding: "1px 6px", borderRadius: 3,
                                  background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text-secondary)",
                                }}>{port}</span>
                              ))}
                              {(!device.open_ports || device.open_ports.length === 0) && (
                                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>None detected</span>
                              )}
                            </div>
                          </div>
                          {(device.risk_reasons?.length ?? 0) > 0 && (
                            <div>
                              <p style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Risk Factors</p>
                              <ul style={{ listStyle: "none", padding: 0 }}>
                                {device.risk_reasons!.map((reason, i) => (
                                  <li key={i} style={{ fontSize: 12, color: "var(--warn-text)", marginBottom: 2, paddingLeft: 10, position: "relative" }}>
                                    <span style={{ position: "absolute", left: 0, top: 0, opacity: 0.5 }}>·</span>
                                    {reason}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>

        {sorted.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12" style={{ color: "var(--text-muted)" }}>
            <HelpCircle className="w-8 h-8 mb-2 opacity-30" />
            <p style={{ fontSize: 13 }}>No devices match this filter</p>
          </div>
        )}
      </div>

      <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
        Showing {sorted.length} of {devices.length} devices — click a row to expand
      </p>
    </div>
  );
}
