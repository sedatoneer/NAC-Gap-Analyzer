import { useState, useCallback } from "react";
import { Shield, Download, RotateCcw, Github } from "lucide-react";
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
      await new Promise((r) => setTimeout(r, 300));
      setScanResult(result);
      setAppState("results");
    } catch (err: any) {
      clearInterval(progressInterval);
      setScanError(err?.message || "Scan failed — is the backend running on :8000?");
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
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg-0)", color: "var(--text-primary)" }}>
      {/* Header */}
      <header style={{ background: "var(--bg-1)", borderBottom: "1px solid var(--border)" }}
        className="flex-shrink-0 px-5 py-0 flex items-center justify-between sticky top-0 z-50 h-12">
        <div className="flex items-center gap-2.5">
          <Shield className="w-4 h-4" style={{ color: "var(--accent)" }} />
          <span style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 600, letterSpacing: "-0.01em" }}>
            NAC Gap Analyzer
          </span>
          <span style={{
            fontSize: 11, color: "var(--text-muted)", background: "var(--bg-2)",
            border: "1px solid var(--border)", borderRadius: 4, padding: "1px 6px",
          }}>v1.0</span>
        </div>

        <div className="flex items-center gap-1.5">
          {appState === "results" && (
            <>
              {simulationResult && (
                <button onClick={handleDownloadReport} disabled={isDownloading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium"
                  style={{ background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>
                  {isDownloading
                    ? <span className="w-3 h-3 rounded-full border border-current border-t-transparent animate-spin" />
                    : <Download className="w-3 h-3" />}
                  Export PDF
                </button>
              )}
              <button onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium"
                style={{ background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>
                <RotateCcw className="w-3 h-3" />
                New Scan
              </button>
            </>
          )}
          <a href="https://github.com/sedatoneer/NAC-Gap-Analyzer" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium"
            style={{ background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>
            <Github className="w-3 h-3" />
            GitHub
          </a>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {/* IDLE */}
        {appState === "idle" && (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="w-full max-w-lg">
              <div className="mb-8">
                <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em", marginBottom: 8 }}>
                  Network Access Control Gap Assessment
                </h1>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                  Discover every device on your network, classify risk levels, and simulate NAC enforcement without deploying any infrastructure.
                </p>
              </div>

              {scanError && (
                <div className="mb-5 flex items-center gap-2 rounded px-3 py-2.5 text-xs"
                  style={{ background: "var(--alert-bg)", border: "1px solid var(--alert-border)", color: "var(--alert-text)" }}>
                  <Shield className="w-3.5 h-3.5 flex-shrink-0" />
                  {scanError}
                </div>
              )}

              <ScanPanel onScan={handleScan} isScanning={false} scanProgress={0} />

              <div className="mt-6 pt-5" style={{ borderTop: "1px solid var(--border-muted)" }}>
                <p style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>CAPABILITIES</p>
                <div className="flex flex-wrap gap-1.5">
                  {["Device fingerprinting", "Risk classification", "NAC policy simulation", "Network topology graph", "PDF report export", "nmap + mock mode"].map((f) => (
                    <span key={f} className="text-xs rounded px-2 py-0.5"
                      style={{ background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SCANNING */}
        {appState === "scanning" && (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center" style={{ maxWidth: 320 }}>
              <div className="relative w-14 h-14 mx-auto mb-5">
                <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                  <circle cx="28" cy="28" r="24" fill="none" stroke="var(--bg-2)" strokeWidth="3" />
                  <circle cx="28" cy="28" r="24" fill="none" stroke="var(--accent)" strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 24}`}
                    strokeDashoffset={`${2 * Math.PI * 24 * (1 - scanProgress / 100)}`}
                    style={{ transition: "stroke-dashoffset 0.3s ease" }} />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
                    {scanProgress}%
                  </span>
                </div>
              </div>
              <p style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>Scanning network...</p>
              <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>Discovering hosts, fingerprinting OS and services</p>
            </div>
          </div>
        )}

        {/* RESULTS */}
        {appState === "results" && scanResult && (
          <div className="flex-1 flex flex-col p-4 gap-3 min-h-0">
            <StatsBar devices={scanResult.devices} simulationResult={simulationResult} />

            <div style={{ fontSize: 11, color: "var(--text-muted)" }} className="flex items-center gap-3">
              <span>Network: <span className="mono" style={{ color: "var(--text-secondary)" }}>{scanResult.network}</span></span>
              <span style={{ color: "var(--border)" }}>·</span>
              <span>{new Date(scanResult.scan_time).toLocaleString()}</span>
              <span style={{ color: "var(--border)" }}>·</span>
              <span className="capitalize">{scanResult.scan_type} scan</span>
              <span style={{ color: "var(--border)" }}>·</span>
              <span>{scanResult.total_count} devices</span>
            </div>

            <div className="flex gap-3 flex-1 min-h-0" style={{ minHeight: 420 }}>
              <div className="flex-1 min-w-0">
                <NetworkGraph devices={scanResult.devices} onSelectDevice={setSelectedDevice} />
              </div>
              <div className="flex-shrink-0 overflow-y-auto" style={{ width: 340 }}>
                <div className="h-full rounded" style={{ background: "var(--bg-1)", border: "1px solid var(--border)", padding: 14 }}>
                  <PolicySimulator devices={scanResult.devices} onSimulationResult={setSimulationResult} />
                </div>
              </div>
            </div>

            <div className="flex-shrink-0" style={{ minHeight: 260, maxHeight: 340 }}>
              <DeviceTable devices={scanResult.devices} onSelectDevice={setSelectedDevice} selectedDevice={selectedDevice} />
            </div>
          </div>
        )}
      </main>

      <footer className="flex-shrink-0 px-5 py-2.5 flex items-center justify-between"
        style={{ borderTop: "1px solid var(--border-muted)" }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>NAC Gap Analyzer — MIT License</span>
        <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "monospace" }}>
          FastAPI · nmap · React · D3
        </span>
      </footer>
    </div>
  );
}
