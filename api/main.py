from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from fastapi import HTTPException
from fastapi.responses import FileResponse

from api.services.report_service import (
    list_reports,
    read_report,
    get_report_availability,
    resolve_html_report,
)

# ---------------------------------------------------------
# APPLICATION CONFIGURATION
# ---------------------------------------------------------

APP_NAME = "ModelAudit API"
APP_VERSION = "1.0.0"


app = FastAPI(
    title=APP_NAME,
    description=(
        "Local API for the ModelAudit model supply-chain "
        "auditing and evidence analysis platform."
    ),
    version=APP_VERSION,
)


# ---------------------------------------------------------
# CORS CONFIGURATION
# ---------------------------------------------------------

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


# ---------------------------------------------------------
# ROOT ENDPOINT
# ---------------------------------------------------------

@app.get("/")
async def root():
    return {
        "application": APP_NAME,
        "version": APP_VERSION,
        "message": "ModelAudit API is running.",
        "documentation": "/docs",
    }


# ---------------------------------------------------------
# HEALTH ENDPOINT
# ---------------------------------------------------------

@app.get("/api/health")
async def health_check():

    return {
        "status": "healthy",
        "application": APP_NAME,
        "version": APP_VERSION,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": "local",
        "engine": "ModelAudit",
    }


# ---------------------------------------------------------
# API INFORMATION
# ---------------------------------------------------------

@app.get("/api/info")
async def api_information():

    return {
        "name": APP_NAME,
        "version": APP_VERSION,
        "description": (
            "Model supply-chain auditing and "
            "model integrity analysis."
        ),
        "capabilities": [
            "Checkpoint integrity analysis",
            "Static weight analysis",
            "Activation analysis",
            "Behavioral drift analysis",
            "Trigger analysis",
            "Layer localization",
            "Mitigation validation",
            "Unified risk assessment",
            "Evidence reporting",
        ],
        "documentation": "/docs",
    }# ---------------------------------------------------------
# REPORT AVAILABILITY
# ---------------------------------------------------------

@app.get("/api/reports")
async def reports_endpoint():

    return get_report_availability()

# ---------------------------------------------------------
# FINAL HTML REPORT
# ---------------------------------------------------------

@app.get("/api/reports/html")
async def html_report_endpoint():

    try:

        report_path = resolve_html_report()

        return FileResponse(
            path=report_path,
            media_type="text/html",
            filename="final_modelaudit_report.html",
        )

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )

# ---------------------------------------------------------
# INDIVIDUAL JSON REPORT
# ---------------------------------------------------------

@app.get("/api/reports/{report_name}")
async def individual_report_endpoint(report_name: str):

    try:

        report = read_report(report_name)

        return {
            "status": "success",
            "report_name": report_name,
            "data": report,
        }

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )

    except ValueError as exc:

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except RuntimeError as exc:

        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )




