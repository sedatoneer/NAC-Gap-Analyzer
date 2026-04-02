from fastapi import APIRouter
from typing import Optional
from models.schemas import ScanRequest, ScanResult
from core.scanner import scan_network, get_interfaces
from core.fingerprinter import fingerprint_devices

router = APIRouter()

_last_result: Optional[ScanResult] = None


@router.post("/scan", response_model=ScanResult)
async def start_scan(request: ScanRequest) -> ScanResult:
    global _last_result
    result = scan_network(target=request.target, scan_type=request.scan_type or "quick")
    enriched_devices = fingerprint_devices(result.devices)
    result.devices = enriched_devices
    _last_result = result
    return result


@router.get("/scan/result", response_model=Optional[ScanResult])
async def get_last_result() -> Optional[ScanResult]:
    return _last_result


@router.get("/interfaces")
async def list_interfaces():
    return {"interfaces": get_interfaces()}
