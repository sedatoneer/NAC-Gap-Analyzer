import { useState, useCallback } from "react";
import { Shield, Download, RefreshCw, Github } from "lucide-react";
import type { Device, ScanResult, SimulationResult } from "./types";
import { startScan, generateReport } from "./lib/api";
import ScanPanel from "./components/ScanPanel";
import StatsBar from "./components/StatsBar";
import NetworkGraph from "./components/NetworkGraph";
import DeviceTable from "./components/DeviceTable";
import PolicySimulator from "./components/PolicySimulator";

type AppState = "idle" | "scanning" | "results";

export default function App() {
  const [appState, setAppState] = useState<AppState>("idle");
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleScan = useCallback(async (target: string | undefined, scanType: string) => {
    setAppState("scanning");
    setScanProgress(0);
    setScanError(null);
    setSimulationResult(null);

    // Animate progress
    const progressInterval = setInterval(() => {
      setScanProgress((p) => {
        if (p >= 85) { clearInterval(progressInterval); return 85; }
        return p + (scanType === "deep" ? 1 : 2);
      });
    }, 200);

    try {
      const result = await startScan({ target, scan_type: scanType });
      clearInterval(progressInterval);
      setScanProgress(100);
      await new Promise((r) => setTimeout(r, 400));
      setScanResult(result);
      setAppState("results");
    } catch (err: any) {
      clearInterval(progressInterval);
      setScanError(err?.message || "Scan failed — is the backend running?");
      setAppState("idle");
    } finally {
      setScanProgress(0);
    }
  }, []);

  const handleReset = useCallback(() => {
    setAppState("idle");
    setScanResult(null);
    setSimulationResult(null);
    setSelectedDevice(null);
    setScanError(null);
  }, []);

  const handleDownloadReport = useCallback(async () => {
    if (!scanResult || !simulationResult) return;
    setIsDownloading(true);
    try {
      const blob = await generateReport(scanResult, simulationResult);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nac-gap-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Report download failed", err);
    } finally {
      setIsDownloading(false);
    }
  }, [scanResult, simulationResult]);

  return (
    <div className="min-h-screen bg-[#0a0e1a] text-white flex flex-col">
      {/* Navbar */}
      <nav className="flex-shrink-0 bg-[#0d1424]/90 backdrop-blur-sm border-b border-[#1e2a3a] px-6 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-500/40 flex items-center justify-center">
            <Shield className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h1 className="text-white font-bold text-sm tracking-tight">NAC Gap Analyzer</h1>
            <p className="text-[#475569] text-[10px] leading-none">Network Access Control Gap Assessment</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {appState === "results" && (
            <>
              {simulationResult && (
                <button
                  onClick={handleDownloadReport}
                  disabled={isDownloading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#374151] text-[#94a3b8] hover:border-blue-500/50 hover:text-blue-400 transition-colors disabled:opacity-50"
                >
                  {isDownloading ? (
                    <span className="w-3.5 h-3.5 border border-white/20 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Export PDF
                </button>
              )}
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#374151] text-[#94a3b8] hover:border-green-500/50 hover:text-green-400 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                New Scan
              </button>
            </>
          )}
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#374151] text-[#64748b] hover:text-white hover:border-[#64748b] transition-colors"
          >
            <Github className="w-3.5 h-3.5" />
            GitHub
          </a>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 flex flex-col">
        {/* IDLE state */}
        {appState === "idle" && (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            {/* Hero */}
            <div className="text-center mb-10 max-w-xl">
              <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/25 rounded-full px-4 py-1.5 text-blue-400 text-xs font-semibold mb-5 tracking-wider uppercase">
                <Shield className="w-3.5 h-3.5" />
                Open-Source NAC Assessment
              </div>
              <h2 className="text-4xl font-black text-white mb-3 leading-tight">
                See What's Hiding on
                <br />
                <span className="text-blue-400">Your Network</span>
              </h2>
              <p className="text-[#64748b] text-base leading-relaxed">
                Discover every device, fingerprint its risk level, and simulate exactly what a NAC system would enforce — without deploying anything.
              </p>
            </div>

            {scanError && (
              <div className="mb-6 flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm max-w-md w-full">
                <Shield className="w-4 h-4 flex-shrink-0" />
                {scanError}
              </div>
            )}

            <ScanPanel onScan={handleScan} isScanning={false} scanProgress={0} />

            {/* Feature pills */}
            <div className="flex flex-wrap justify-center gap-2 mt-8">
              {[
                "Device Fingerprinting",
                "Risk Classification",
                "NAC Policy Simulation",
                "D3 Network Graph",
                "PDF Reports",
                "nmap + Mock Mode",
              ].map((f) => (
                <span key={f} className="text-xs text-[#475569] bg-[#111827] border border-[#1e2a3a] rounded-full px-3 py-1">
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* SCANNING state */}
        {appState === "scanning" && (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="text-center max-w-sm">
              <div className="relative w-20 h-20 mx-auto mb-6">
                <div className="absolute inset-0 rounded-full border-2 border-blue-500/20" />
                <div className="absolute inset-0 rounded-full border-2 border-blue-500/40 animate-ping" />
                <div className="absolute inset-2 rounded-full border-2 border-blue-400 animate-spin border-t-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Shield className="w-7 h-7 text-blue-400" />
                </div>
              </div>
              <h3 className="text-white font-bold text-lg mb-2">Scanning Network...</h3>
              <p className="text-[#64748b] text-sm mb-6">Discovering devices, fingerprinting OS and services</p>
              <div className="w-full bg-[#1e2a3a] rounded-full h-2 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${scanProgress}%`,
                    background: "linear-gradient(90deg, #3b82f6, #22c55e)",
                  }}
                />
              </div>
              <p className="text-[#475569] text-xs mt-2">{scanProgress}%</p>
            </div>
            <ScanPanel onScan={handleScan} isScanning={true} scanProgress={scanProgress} />
          </div>
        )}

        {/* RESULTS state */}
        {appState === "results" && scanResult && (
          <div className="flex-1 flex flex-col p-4 gap-4 min-h-0">
            {/* Stats bar */}
            <StatsBar devices={scanResult.devices} simulationResult={simulationResult} />

            {/* Scan metadata */}
            <div className="flex items-center gap-4 text-xs text-[#475569]">
              <span>Network: <span className="text-[#64748b] font-mono">{scanResult.network}</span></span>
              <span>Scanned: <span className="text-[#64748b]">{new Date(scanResult.scan_time).toLocaleString()}</span></span>
              <span>Type: <span className="text-[#64748b] capitalize">{scanResult.scan_type}</span></span>
              <span>{scanResult.total_count} devices found</span>
            </div>

            {/* Main layout: Graph + Simulator */}
            <div className="flex gap-4 flex-1 min-h-0" style={{ minHeight: "420px" }}>
              {/* Network graph (left, 60%) */}
              <div className="flex-1" style={{ minWidth: 0 }}>
                <div className="h-full min-h-[400px]">
                  <NetworkGraph
                    devices={scanResult.devices}
                    onSelectDevice={setSelectedDevice}
                  />
                </div>
              </div>

              {/* Policy simulator (right, 40%) */}
              <div
                className="flex-shrink-0 overflow-y-auto"
                style={{ width: "360px" }}
              >
                <div className="bg-[#111827] rounded-xl border border-[#1e2a3a] p-4 h-full">
                  <PolicySimulator
                    devices={scanResult.devices}
                    onSimulationResult={setSimulationResult}
                  />
                </div>
              </div>
            </div>

            {/* Device table */}
            <div
              className="flex-shrink-0"
              style={{ minHeight: "280px", maxHeight: "380px" }}
            >
              <DeviceTable
                devices={scanResult.devices}
                onSelectDevice={setSelectedDevice}
                selectedDevice={selectedDevice}
              />
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="flex-shrink-0 border-t border-[#1e2a3a] px-6 py-3 flex items-center justify-between">
        <p className="text-[#374151] text-xs">NAC Gap Analyzer — MIT License</p>
        <p className="text-[#374151] text-xs">
          Backend: <span className="font-mono">FastAPI + nmap</span> · Frontend: <span className="font-mono">React + D3 + Tailwind</span>
        </p>
      </footer>
    </div>
  );
}
