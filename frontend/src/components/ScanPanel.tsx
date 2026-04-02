import { useState, useEffect } from "react";
import { Search, Wifi, Settings, AlertCircle } from "lucide-react";
import type { NetworkInterface } from "../types";
import { getInterfaces } from "../lib/api";

interface Props {
  onScan: (target: string | undefined, scanType: string) => void;
  isScanning: boolean;
  scanProgress: number;
}

export default function ScanPanel({ onScan, isScanning, scanProgress }: Props) {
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

  const buttonTarget = autoDetect
    ? selectedInterface?.subnet || "192.168.1.0/24"
    : manualTarget || "enter a target";

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-[#111827] rounded-2xl border border-[#1e2a3a] p-6 shadow-2xl">
        {/* Interface selector */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-2">
            <Wifi className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
            Network Interface
          </label>
          {loadingInterfaces ? (
            <div className="h-10 bg-[#0d1424] rounded-lg animate-pulse" />
          ) : interfaceError ? (
            <div className="flex items-center gap-2 text-amber-400 text-xs bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              Backend unavailable — using mock data
            </div>
          ) : (
            <select
              value={selectedInterface?.name || ""}
              onChange={(e) => {
                const iface = interfaces.find((i) => i.name === e.target.value);
                setSelectedInterface(iface || null);
              }}
              className="w-full bg-[#0d1424] border border-[#374151] text-white text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500 transition-colors"
            >
              {interfaces.map((iface) => (
                <option key={iface.name} value={iface.name}>
                  {iface.name} — {iface.ip} ({iface.subnet})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Target config */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-2">
            <Settings className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
            Scan Target
          </label>
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={() => setAutoDetect(true)}
              className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all duration-150 border"
              style={
                autoDetect
                  ? { color: "#3b82f6", backgroundColor: "rgba(59,130,246,0.15)", borderColor: "rgba(59,130,246,0.4)" }
                  : { color: "#6b7280", backgroundColor: "transparent", borderColor: "#374151" }
              }
            >
              Auto Detect
            </button>
            <button
              onClick={() => setAutoDetect(false)}
              className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all duration-150 border"
              style={
                !autoDetect
                  ? { color: "#3b82f6", backgroundColor: "rgba(59,130,246,0.15)", borderColor: "rgba(59,130,246,0.4)" }
                  : { color: "#6b7280", backgroundColor: "transparent", borderColor: "#374151" }
              }
            >
              Manual Range
            </button>
          </div>
          {!autoDetect && (
            <input
              type="text"
              placeholder="e.g. 192.168.1.0/24 or 10.0.0.1-254"
              value={manualTarget}
              onChange={(e) => setManualTarget(e.target.value)}
              className="w-full bg-[#0d1424] border border-[#374151] text-white text-sm rounded-lg px-3 py-2.5 font-mono placeholder-[#374151] focus:outline-none focus:border-blue-500 transition-colors"
            />
          )}
          {autoDetect && selectedInterface && (
            <p className="text-[#64748b] text-xs font-mono">
              Target: <span className="text-blue-400">{selectedInterface.subnet}</span>
            </p>
          )}
        </div>

        {/* Scan type */}
        <div className="mb-6">
          <label className="block text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-2">
            Scan Depth
          </label>
          <div className="flex gap-2">
            {(["quick", "deep"] as const).map((type) => (
              <label
                key={type}
                className="flex-1 flex items-center gap-2 cursor-pointer rounded-lg px-3 py-2.5 border transition-all duration-150"
                style={
                  scanType === type
                    ? { borderColor: "rgba(59,130,246,0.4)", backgroundColor: "rgba(59,130,246,0.1)" }
                    : { borderColor: "#374151", backgroundColor: "transparent" }
                }
              >
                <input
                  type="radio"
                  name="scanType"
                  value={type}
                  checked={scanType === type}
                  onChange={() => setScanType(type)}
                  className="accent-blue-500"
                />
                <div>
                  <p className="text-white text-xs font-semibold capitalize">{type}</p>
                  <p className="text-[#64748b] text-[10px]">
                    {type === "quick" ? "Host discovery only (~10s)" : "Full OS + service scan (~60s)"}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Progress bar (visible while scanning) */}
        {isScanning && (
          <div className="mb-4">
            <div className="flex justify-between text-xs text-[#64748b] mb-1.5">
              <span>Scanning {buttonTarget}...</span>
              <span>{scanProgress}%</span>
            </div>
            <div className="h-1.5 bg-[#1e2a3a] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${scanProgress}%`,
                  background: "linear-gradient(90deg, #3b82f6, #22c55e)",
                }}
              />
            </div>
          </div>
        )}

        {/* Scan button */}
        <button
          onClick={handleScan}
          disabled={isScanning}
          className="w-full py-4 rounded-xl font-bold text-base relative overflow-hidden transition-all duration-200 disabled:cursor-not-allowed"
          style={{
            background: isScanning
              ? "linear-gradient(135deg, #1e3a5f, #1e3a5f)"
              : "linear-gradient(135deg, #3b82f6, #1d4ed8)",
            color: "white",
            boxShadow: isScanning ? "none" : "0 6px 30px rgba(59,130,246,0.45)",
          }}
        >
          <span className="relative z-10 flex items-center justify-center gap-3">
            {isScanning ? (
              <>
                <span className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                Scanning Network...
              </>
            ) : (
              <>
                <Search className="w-5 h-5" />
                SCAN NETWORK
              </>
            )}
          </span>

          {!isScanning && (
            <>
              <div className="absolute inset-0 rounded-xl opacity-0 hover:opacity-100 transition-opacity duration-150 bg-white/10" />
              <div
                className="absolute inset-0 rounded-xl"
                style={{
                  background: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
                  filter: "blur(12px)",
                  opacity: 0.3,
                  transform: "scale(1.05)",
                  zIndex: -1,
                }}
              />
            </>
          )}
        </button>

        {!isScanning && (
          <p className="text-center text-[#374151] text-xs mt-3">
            No nmap? Mock data (15 devices) is used automatically
          </p>
        )}
      </div>
    </div>
  );
}
