from fastapi import APIRouter
from fastapi.responses import Response
from models.schemas import ReportRequest
from core.reporter import generate_report

router = APIRouter()


@router.post("/report")
async def create_report(request: ReportRequest) -> Response:
    pdf_bytes = generate_report(request.scan_result, request.simulation_result)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=nac-gap-report.pdf"},
    )
