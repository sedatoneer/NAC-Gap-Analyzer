import axios from "axios";
import type { ScanResult, SimulationResult, NetworkInterface, ScanRequest, SimulateRequest } from "../types";

const client = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
  timeout: 120000,
});

export async function startScan(request: ScanRequest): Promise<ScanResult> {
  const response = await client.post<ScanResult>("/scan", request);
  return response.data;
}

export async function getLastScanResult(): Promise<ScanResult | null> {
  const response = await client.get<ScanResult | null>("/scan/result");
  return response.data;
}

export async function getInterfaces(): Promise<NetworkInterface[]> {
  const response = await client.get<{ interfaces: NetworkInterface[] }>("/interfaces");
  return response.data.interfaces;
}

export async function runSimulation(request: SimulateRequest): Promise<SimulationResult> {
  const response = await client.post<SimulationResult>("/simulate", request);
  return response.data;
}

export async function generateReport(
  scanResult: ScanResult,
  simulationResult: SimulationResult
): Promise<Blob> {
  const response = await client.post(
    "/report",
    { scan_result: scanResult, simulation_result: simulationResult },
    { responseType: "blob" }
  );
  return response.data;
}
