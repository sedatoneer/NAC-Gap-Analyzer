from fastapi import APIRouter
from models.schemas import SimulateRequest, SimulationResult
from core.simulator import simulate_nac

router = APIRouter()


@router.post("/simulate", response_model=SimulationResult)
async def run_simulation(request: SimulateRequest) -> SimulationResult:
    return simulate_nac(request.devices, request.policy_level)
