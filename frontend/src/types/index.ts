export interface Device {
  ip: string;
  mac: string;
  hostname: string;
  os_guess: string;
  open_ports: number[];
  vendor: string;
  device_type?: string;
  risk_level?: string;
  risk_reasons?: string[];
}

export interface ScanResult {
  devices: Device[];
  scan_time: string;
  network: string;
  total_count: number;
  scan_type: string;
}

export interface SimulationResult {
  allowed: Device[];
  blocked: Device[];
  quarantined: Device[];
  unknown: Device[];
  summary: {
    allowed: number;
    blocked: number;
    quarantined: number;
    unknown: number;
    total: number;
  };
  nac_value_score: number;
  policy_level: number;
}

export interface ScanRequest {
  target?: string;
  scan_type?: string;
}

export interface SimulateRequest {
  devices: Device[];
  policy_level: number;
}

export interface NetworkInterface {
  name: string;
  ip: string;
  netmask: string;
  subnet: string;
}
