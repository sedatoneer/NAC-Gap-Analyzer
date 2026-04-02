import { useState, useEffect } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";
import type { NetworkInterface } from "../types";
import { getInterfaces } from "../lib/api";

interface Props {
  onScan: (target: string | undefined, scanType: string) => void;
  isScanning: boolean;
  scanProgress: number;
}

export default function ScanPanel({ onScan, isScanning }: Props) {
  const [interfaces, setInterfaces] = useState<NetworkInterface[]>([]);
  const [selectedInterface, setSelectedInterface] = useState<NetworkInterface | null>(null);
  const [autoDetect, setAutoDetect] = useState(true);
  const [manualTarget, setManualTarget] = useState("");
  const [scanType, setScanType] = useState<"quick" | "deep">("quick");
  const [loadingInterfaces, setLoadingInterfaces] = useState(true);
  const [interfaceError, setInterfaceError] = useState(false);

  useEffect(() => {
    getInterfaces()
      .then((ifaces) => {
        setInterfaces(ifaces);
        if (ifaces.length > 0) setSelectedInterface(ifaces[0]);
        setLoadingInterfaces(false);
      })
      .catch(() => {
        setLoadingInterfaces(false);
        setInterfaceError(true);
      });
  }, []);

  function handleScan() {
    if (isScanning) return;
    let target: string | undefined;
    if (!autoDetect && manualTarget.trim()) {
      target = manualTarget.trim();
    } else if (selectedInterface?.subnet) {
      target = selectedInterface.subnet;
    }
    onScan(target, scanType);
  }

  const labelStyle: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    display: "block",
    marginBottom: 6,
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    background: "var(--bg-0)",
    border: "1px solid var(--border)",
    color: "var(--text-primary)",
    fontSize: 12,
    padding: "6px 10px",
    borderRadius: 5,
    outline: "none",
    fontFamily: "inherit",
  };

  return (
    <div className="rounded-md" style={{ background: "var(--bg-1)", border: "1px solid var(--border)", padding: 20 }}>

      {/* Interface */}
      <div style={{ marginBottom: 16 }}>
        <label style={labelStyle}>Network interface</label>
        {loadingInterfaces ? (
          <div style={{ height: 32, background: "var(--bg-2)", borderRadius: 5 }} />
        ) : interfaceError ? (
          <div className="flex items-center gap-2 rounded px-3 py-2 text-xs"
            style={{ background: "var(--warn-bg)", border: "1px solid var(--warn-border)", color: "var(--warn-text)" }}>
            <AlertCircle className="w-3.5 h-3.5" />
            Backend unavailable — mock data will be used
          </div>
        ) : (
          <div className="relative">
            <select
              value={selectedInterface?.name || ""}
              onChange={(e) => {
                const iface = interfaces.find((i) => i.name === e.target.value);
                setSelectedInterface(iface || null);
              }}
              style={{ ...inputStyle, appearance: "none", paddingRight: 28, cursor: "pointer" }}>
              {interfaces.map((iface) => (
                <option key={iface.name} value={iface.name}>
                  {iface.name} — {iface.ip}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none"
              style={{ color: "var(--text-muted)" }} />
          </div>
        )}
      </div>

      {/* Scan target */}
      <div style={{ marginBottom: 16 }}>
        <label style={labelStyle}>Scan target</label>
        <div className="flex rounded overflow-hidden" style={{ border: "1px solid var(--border)", marginBottom: 8 }}>
          {(["Auto detect", "Manual range"] as const).map((opt, i) => {
            const isActive = i === 0 ? autoDetect : !autoDetect;
            return (
              <button key={opt} onClick={() => setAutoDetect(i === 0)}
                className="flex-1 py-1.5 text-xs font-medium"
                style={{
                  background: isActive ? "var(--accent)" : "var(--bg-0)",
                  color: isActive ? "#fff" : "var(--text-secondary)",
                  borderRight: i === 0 ? "1px solid var(--border)" : "none",
                }}>
                {opt}
              </button>
            );
          })}
        </div>
        {!autoDetect ? (
          <input
            type="text"
            placeholder="e.g. 192.168.1.0/24"
            value={manualTarget}
            onChange={(e) => setManualTarget(e.target.value)}
            style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace" }}
          />
        ) : selectedInterface && (
          <p style={{ fontSize: 11, color: "var(--text-muted)" }}>
            Target:{" "}
            <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "var(--text-secondary)" }}>
              {selectedInterface.subnet}
            </span>
          </p>
        )}
      </div>

      {/* Scan depth */}
      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>Scan depth</label>
        <div className="flex gap-2">
          {(["quick", "deep"] as const).map((type) => (
            <label key={type} className="flex-1 flex items-center gap-2 rounded cursor-pointer px-3 py-2"
              style={{
                background: scanType === type ? "var(--bg-0)" : "transparent",
                border: `1px solid ${scanType === type ? "var(--accent)" : "var(--border)"}`,
              }}>
              <input type="radio" name="scanType" value={type} checked={scanType === type}
                onChange={() => setScanType(type)} style={{ accentColor: "var(--accent)" }} />
              <div>
                <p style={{ fontSize: 12, fontWeight: 600, color: "var(--text-primary)", textTransform: "capitalize" }}>{type}</p>
                <p style={{ fontSize: 10, color: "var(--text-muted)" }}>
                  {type === "quick" ? "Host discovery only (~10s)" : "OS + service scan (~60s)"}
                </p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Scan button */}
      <button
        onClick={handleScan}
        disabled={isScanning}
        className="w-full py-2.5 rounded text-sm font-semibold flex items-center justify-center gap-2"
        style={{
          background: isScanning ? "var(--bg-2)" : "var(--accent)",
          color: isScanning ? "var(--text-muted)" : "#fff",
          border: "1px solid transparent",
          cursor: isScanning ? "not-allowed" : "pointer",
          letterSpacing: "-0.01em",
        }}>
        {isScanning ? (
          <>
            <span className="w-3.5 h-3.5 rounded-full border border-current border-t-transparent animate-spin" />
            Scanning...
          </>
        ) : "Run Scan"}
      </button>

      {!isScanning && (
        <p className="text-center mt-2.5" style={{ fontSize: 11, color: "var(--text-muted)" }}>
          nmap not installed? Mock data (15 devices) loads automatically.
        </p>
      )}
    </div>
  );
}
