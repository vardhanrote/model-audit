from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from api.services.report_service import (
    get_report_availability,
    read_report,
    resolve_html_report,
)

from api.services.audit_service import audit_service

from api.schemas.audit import (
    AuditCreateRequest,
    AuditValidationRequest,
)


APP_NAME = "ModelAudit API"
APP_VERSION = "1.1.0"


app = FastAPI(
    title=APP_NAME,
    description=(
        "Local API for the ModelAudit model supply-chain "
        "auditing and evidence analysis platform."
    ),
    version=APP_VERSION,
)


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


# --------------------------------------------------
# GENERAL ENDPOINTS
# --------------------------------------------------

@app.get("/")
async def root():

    return {
        "application": APP_NAME,
        "version": APP_VERSION,
        "message": "ModelAudit API is running.",
        "documentation": "/docs",
    }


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
            "Background audit execution",
        ],
        "documentation": "/docs",
    }


# --------------------------------------------------
# EXISTING REPORT ENDPOINTS
# --------------------------------------------------

@app.get("/api/reports")
async def reports_endpoint():

    return get_report_availability()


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


# --------------------------------------------------
# AUDIT VALIDATION
# --------------------------------------------------

@app.post("/api/audits/validate")
async def validate_audit_endpoint(
    request: AuditValidationRequest,
):

    try:

        result = audit_service.validate_audit_request(
            base_path=request.base_path,
            candidate_path=request.candidate_path,
            modules=request.modules.model_dump(),
        )

        return {
            "status": "valid",
            "message": "Checkpoint directories passed initial validation.",
            "base": result["base"],
            "candidate": result["candidate"],
            "modules": result["modules"],
        }

    except ValueError as exc:

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


# --------------------------------------------------
# START AUDIT
# --------------------------------------------------

@app.post("/api/audits", status_code=202)
async def create_audit_endpoint(
    request: AuditCreateRequest,
):

    try:

        result = audit_service.submit_audit(
            base_path=request.base_path,
            candidate_path=request.candidate_path,
            audit_name=request.audit_name,
            modules=request.modules.model_dump(),
            configuration=request.configuration.model_dump(),
        )

        return {
            "status": "accepted",
            "message": "Audit accepted for background execution.",
            "audit": result,
        }

    except ValueError as exc:

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except RuntimeError as exc:

        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )


# --------------------------------------------------
# LIST AUDITS
# --------------------------------------------------

@app.get("/api/audits")
async def list_audits_endpoint():

    return {
        "audits": audit_service.list_audits(),
        "count": len(audit_service.list_audits()),
    }


# --------------------------------------------------
# AUDIT STATUS
# --------------------------------------------------

@app.get("/api/audits/{audit_id}")
async def get_audit_endpoint(audit_id: str):

    try:

        return audit_service.get_audit(audit_id)

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )


# --------------------------------------------------
# AUDIT RESULTS
# --------------------------------------------------

@app.get("/api/audits/{audit_id}/results")
async def get_audit_results_endpoint(audit_id: str):

    try:

        return {
            "status": "success",
            "audit_id": audit_id,
            "data": audit_service.get_audit_results(audit_id),
        }

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )

    except RuntimeError as exc:

        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )