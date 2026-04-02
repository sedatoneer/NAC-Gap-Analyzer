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

const RISK_COLORS: Record<string, { text: string; bg: string; dot: string }> = {
  trusted:   { text: "#22c55e", bg: "rgba(34,197,94,0.12)",  dot: "#22c55e" },
  unverified:{ text: "#f59e0b", bg: "rgba(245,158,11,0.12)", dot: "#f59e0b" },
  suspicious:{ text: "#f97316", bg: "rgba(249,115,22,0.12)", dot: "#f97316" },
  rogue:     { text: "#ef4444", bg: "rgba(239,68,68,0.12)",  dot: "#ef4444" },
  unknown:   { text: "#6b7280", bg: "rgba(107,114,128,0.12)",dot: "#6b7280" },
};

const FILTER_TABS: { key: RiskFilter; label: string; color: string }[] = [
  { key: "all",        label: "All",        color: "#94a3b8" },
  { key: "trusted",    label: "Trusted",    color: "#22c55e" },
  { key: "unverified", label: "Unverified", color: "#f59e0b" },
  { key: "suspicious", label: "Suspicious", color: "#f97316" },
  { key: "rogue",      label: "Rogue",      color: "#ef4444" },
];

function DeviceIcon({ type }: { type: string }) {
  const cls = "w-4 h-4 flex-shrink-0";
  switch (type) {
    case "workstation":           return <Monitor className={cls} />;
    case "server":                return <Server className={cls} />;
    case "printer":               return <Printer className={cls} />;
    case "ip_camera":             return <Camera className={cls} />;
    case "voip":                  return <Phone className={cls} />;
    case "iot":                   return <Cpu className={cls} />;
    case "mobile":                return <Smartphone className={cls} />;
    case "network_infrastructure":return <Network className={cls} />;
    default:                      return <HelpCircle className={cls} />;
  }
}

export default function DeviceTable({ devices, onSelectDevice, selectedDevice }: Props) {
  const [filter, setFilter] = useState<RiskFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("ip");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filtered = devices.filter((d) => filter === "all" || d.risk_level === filter);

  const sorted = [...filtered].sort((a, b) => {
    let aVal: any, bVal: any;
    if (sortKey === "port_count") {
      aVal = a.open_ports?.length || 0;
      bVal = b.open_ports?.length || 0;
    } else {
      aVal = a[sortKey as keyof Device] ?? "";
      bVal = b[sortKey as keyof Device] ?? "";
    }
    if (typeof aVal === "string") aVal = aVal.toLowerCase();
    if (typeof bVal === "string") bVal = bVal.toLowerCase();
    if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
    if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
    return 0;
  });

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronUp className="w-3 h-3 opacity-20" />;
    return sortDir === "asc"
      ? <ChevronUp className="w-3 h-3 text-blue-400" />
      : <ChevronDown className="w-3 h-3 text-blue-400" />;
  }

  const filterCounts: Record<RiskFilter, number> = {
    all: devices.length,
    trusted:    devices.filter((d) => d.risk_level === "trusted").length,
    unverified: devices.filter((d) => d.risk_level === "unverified").length,
    suspicious: devices.filter((d) => d.risk_level === "suspicious").length,
    rogue:      devices.filter((d) => d.risk_level === "rogue").length,
  };

  return (
    <div className="flex flex-col h-full">
      {/* Filter tabs */}
      <div className="flex gap-1 mb-3 flex-wrap">
        {FILTER_TABS.map(({ key, label, color }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 border"
            style={
              filter === key
                ? { color, backgroundColor: color + "20", borderColor: color + "60" }
                : { color: "#6b7280", backgroundColor: "transparent", borderColor: "#374151" }
            }
          >
            {label}
            <span className="ml-1.5 opacity-70">{filterCounts[key]}</span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto rounded-xl border border-[#1e2a3a]">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#0d1424] border-b border-[#1e2a3a]">
              <th className="text-left px-3 py-2.5">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("risk_level")}>
                  Risk <SortIcon col="risk_level" />
                </button>
              </th>
              <th className="text-left px-3 py-2.5">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("ip")}>
                  IP Address <SortIcon col="ip" />
                </button>
              </th>
              <th className="text-left px-3 py-2.5">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("hostname")}>
                  Hostname <SortIcon col="hostname" />
                </button>
              </th>
              <th className="text-left px-3 py-2.5 hidden lg:table-cell">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("mac")}>
                  MAC <SortIcon col="mac" />
                </button>
              </th>
              <th className="text-left px-3 py-2.5 hidden xl:table-cell">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("vendor")}>
                  Vendor <SortIcon col="vendor" />
                </button>
              </th>
              <th className="text-left px-3 py-2.5">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("device_type")}>
                  Type <SortIcon col="device_type" />
                </button>
              </th>
              <th className="text-left px-3 py-2.5">
                <button className="flex items-center gap-1 text-[#64748b] text-xs font-semibold uppercase tracking-wider hover:text-white transition-colors" onClick={() => handleSort("port_count")}>
                  Ports <SortIcon col="port_count" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((device) => {
              const risk = device.risk_level || "unknown";
              const colors = RISK_COLORS[risk] || RISK_COLORS.unknown;
              const isSelected = selectedDevice?.ip === device.ip;
              const isExpanded = expandedRow === device.ip;

              return (
                <>
                  <tr
                    key={device.ip}
                    className="border-b border-[#1e2a3a]/50 cursor-pointer transition-all duration-150"
                    style={{
                      backgroundColor: isSelected
                        ? "rgba(59,130,246,0.12)"
                        : isExpanded
                        ? "rgba(255,255,255,0.03)"
                        : undefined,
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected)(e.currentTarget as HTMLElement).style.backgroundColor = "rgba(255,255,255,0.03)";
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected)(e.currentTarget as HTMLElement).style.backgroundColor = isExpanded ? "rgba(255,255,255,0.03)" : "";
                    }}
                    onClick={() => {
                      setExpandedRow(isExpanded ? null : device.ip);
                      onSelectDevice?.(isSelected ? null : device);
                    }}
                  >
                    {/* Risk */}
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{
                            backgroundColor: colors.dot,
                            boxShadow: risk === "rogue" ? `0 0 6px ${colors.dot}` : "none",
                          }}
                        />
                        <span
                          className="text-xs font-bold uppercase px-2 py-0.5 rounded"
                          style={{ color: colors.text, backgroundColor: colors.bg }}
                        >
                          {risk}
                        </span>
                      </div>
                    </td>
                    {/* IP */}
                    <td className="px-3 py-2.5">
                      <span className="font-mono text-xs text-white font-semibold">{device.ip}</span>
                    </td>
                    {/* Hostname */}
                    <td className="px-3 py-2.5">
                      <span className="text-[#94a3b8] text-xs">{device.hostname || <span className="text-[#374151]">—</span>}</span>
                    </td>
                    {/* MAC */}
                    <td className="px-3 py-2.5 hidden lg:table-cell">
                      <span className="font-mono text-[10px] text-[#64748b]">{device.mac}</span>
                    </td>
                    {/* Vendor */}
                    <td className="px-3 py-2.5 hidden xl:table-cell">
                      <span className="text-[#94a3b8] text-xs">{device.vendor || "Unknown"}</span>
                    </td>
                    {/* Type */}
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[#94a3b8]">
                        <DeviceIcon type={device.device_type || "unknown"} />
                        <span className="text-xs capitalize hidden sm:inline">{device.device_type?.replace("_", " ") || "unknown"}</span>
                      </div>
                    </td>
                    {/* Ports */}
                    <td className="px-3 py-2.5">
                      <span className="text-[#94a3b8] text-xs font-mono">{device.open_ports?.length || 0}</span>
                    </td>
                  </tr>

                  {/* Expanded row */}
                  {isExpanded && (
                    <tr key={`${device.ip}-expanded`} className="border-b border-[#1e2a3a]/50">
                      <td colSpan={7} className="px-4 py-3 bg-[#0d1424]">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                          <div>
                            <p className="text-[#64748b] mb-1 uppercase tracking-wider text-[10px]">OS Detection</p>
                            <p className="text-[#94a3b8]">{device.os_guess || "Unknown"}</p>
                          </div>
                          <div>
                            <p className="text-[#64748b] mb-1 uppercase tracking-wider text-[10px]">Open Ports</p>
                            <div className="flex flex-wrap gap-1">
                              {(device.open_ports || []).map((port) => (
                                <span
                                  key={port}
                                  className="font-mono px-1.5 py-0.5 rounded text-[10px] bg-[#1e2a3a] text-[#94a3b8]"
                                >
                                  {port}
                                </span>
                              ))}
                            </div>
                          </div>
                          {(device.risk_reasons?.length ?? 0) > 0 && (
                            <div>
                              <p className="text-[#64748b] mb-1 uppercase tracking-wider text-[10px]">Risk Reasons</p>
                              <ul className="space-y-1">
                                {device.risk_reasons!.map((reason, i) => (
                                  <li key={i} className="text-amber-400/80 flex items-start gap-1">
                                    <span className="text-amber-500 mt-0.5">▸</span>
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
          <div className="flex flex-col items-center justify-center py-16 text-[#374151]">
            <HelpCircle className="w-10 h-10 mb-3 opacity-30" />
            <p className="text-sm">No devices match this filter</p>
          </div>
        )}
      </div>

      <p className="text-[#374151] text-xs mt-2">
        Showing {sorted.length} of {devices.length} devices · Click a row to expand
      </p>
    </div>
  );
}
