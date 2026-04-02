from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import scan, simulate, report

app = FastAPI(
    title="NAC Gap Analyzer API",
    description="Network Access Control Gap Assessment Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(scan.router, prefix="/api")
app.include_router(simulate.router, prefix="/api")
app.include_router(report.router, prefix="/api")


@app.get("/")
async def root():
    return {"message": "NAC Gap Analyzer API", "version": "1.0.0", "docs": "/docs"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
