from pydantic import BaseModel
from typing import List, Optional, Dict, Any


class Device(BaseModel):
    ip: str
    mac: str
    hostname: str
    os_guess: str
    open_ports: List[int]
    vendor: str
    device_type: Optional[str] = "unknown"
    risk_level: Optional[str] = "unknown"
    risk_reasons: Optional[List[str]] = []


class ScanResult(BaseModel):
    devices: List[Device]
    scan_time: str
    network: str
    total_count: int
    scan_type: str


class SimulationResult(BaseModel):
    allowed: List[Device]
    blocked: List[Device]
    quarantined: List[Device]
    unknown: List[Device]
    summary: Dict[str, int]
    nac_value_score: int
    policy_level: int


class ScanRequest(BaseModel):
    target: Optional[str] = None
    scan_type: Optional[str] = "quick"


class SimulateRequest(BaseModel):
    devices: List[Device]
    policy_level: int


class ReportRequest(BaseModel):
    scan_result: ScanResult
    simulation_result: SimulationResult
