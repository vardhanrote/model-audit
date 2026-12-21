import logging
import time

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from api import auth, config
from api.logging_setup import get_logger, log_event, setup_logging

from api.services.report_service import (
    get_report_availability,
    read_report,
    resolve_html_report,
)

from api.services.audit_service import audit_service

from api.schemas.audit import (
    AuditCreateRequest,
    AuditValidationRequest,
    LoginRequest,
)


APP_NAME = "ModelAudit API"
APP_VERSION = "1.2.0"

request_logger = get_logger("requests")
auth_logger = get_logger("auth")

router = APIRouter()


@asynccontextmanager
async def lifespan(app: FastAPI):

    log_event(
        get_logger(),
        "server.started",
        version=APP_VERSION,
        environment=config.app_environment(),
        password_required=config.auth_enabled(),
        docs_enabled=config.docs_enabled(),
        models_dir=str(config.models_dir()),
        log_file=str(config.log_file()) if config.log_file() else "off",
    )

    # Audits left QUEUED/RUNNING by a previous server process have
    # no worker thread anymore; mark them failed (and recoverable
    # when their reports exist) so the UI does not wait forever.
    audit_service.mark_interrupted_audits()

    yield


async def auth_and_request_log(request: Request, call_next):
    """
    Checks the session token when a password is configured, then logs
    the request. Successful GET requests are logged at DEBUG level
    because the UI polls audit status every two seconds; everything
    else is logged at INFO (WARNING for 4xx, ERROR for 5xx).
    """

    started = time.perf_counter()

    if auth.requires_token(request) and not auth.verify_token(
        auth.token_from_request(request)
    ):
        response = JSONResponse(
            status_code=401,
            content={"detail": "Sign in required."},
            headers={"WWW-Authenticate": "Bearer"},
        )

    else:

        try:
            response = await call_next(request)
        except Exception as error:
            log_event(
                request_logger,
                "request.error",
                level=logging.ERROR,
                exc_info=error,
                method=request.method,
                path=request.url.path,
            )
            raise

    status = response.status_code

    if status >= 500:
        level = logging.ERROR
    elif status >= 400:
        level = logging.WARNING
    elif request.method in ("GET", "HEAD", "OPTIONS"):
        level = logging.DEBUG
    else:
        level = logging.INFO

    # Only the path is logged: the query string can hold a token.
    log_event(
        request_logger,
        "request",
        level=level,
        method=request.method,
        path=request.url.path,
        status=status,
        duration_ms=round((time.perf_counter() - started) * 1000, 1),
        client=request.client.host if request.client else None,
    )

    return response


# --------------------------------------------------
# GENERAL ENDPOINTS
# --------------------------------------------------

@router.get("/")
async def root():

    return {
        "application": APP_NAME,
        "version": APP_VERSION,
        "message": "ModelAudit API is running.",
        "documentation": "/docs" if config.docs_enabled() else None,
    }


@router.get("/api/health")
async def health_check():

    return {
        "status": "healthy",
        "application": APP_NAME,
        "version": APP_VERSION,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": config.app_environment(),
        "engine": "ModelAudit",
        "auth_required": config.auth_enabled(),
    }


# --------------------------------------------------
# SIGN IN (only used when MODELAUDIT_PASSWORD is set)
# --------------------------------------------------

@router.get("/api/auth/status")
async def auth_status_endpoint(request: Request):

    required = config.auth_enabled()

    return {
        "auth_required": required,
        "authenticated": (
            not required
            or auth.verify_token(auth.token_from_request(request))
        ),
    }


@router.post("/api/auth/login")
async def login_endpoint(request: Request, body: LoginRequest):

    if not config.auth_enabled():
        return {
            "auth_required": False,
            "token": None,
            "expires_at": None,
        }

    client = request.client.host if request.client else "unknown"

    wait = auth.login_throttle.retry_after(client)

    if wait:
        log_event(
            auth_logger,
            "auth.login_throttled",
            level=logging.WARNING,
            client=client,
        )
        raise HTTPException(
            status_code=429,
            detail=(
                "Too many failed sign-in attempts. "
                f"Try again in {wait} seconds."
            ),
            headers={"Retry-After": str(wait)},
        )

    if not auth.check_password(body.password):
        auth.login_throttle.record_failure(client)
        log_event(
            auth_logger,
            "auth.login_failed",
            level=logging.WARNING,
            client=client,
        )
        raise HTTPException(
            status_code=401,
            detail="Incorrect password.",
        )

    auth.login_throttle.reset(client)

    token, expires = auth.create_token()

    log_event(auth_logger, "auth.login", client=client)

    return {
        "auth_required": True,
        "token": token,
        "expires_at": datetime.fromtimestamp(
            expires, timezone.utc
        ).isoformat(),
    }


@router.get("/api/info")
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
        "documentation": "/docs" if config.docs_enabled() else None,
    }


# --------------------------------------------------
# MODEL FOLDERS
# --------------------------------------------------

@router.get("/api/models")
async def list_models_endpoint():

    return audit_service.list_models()


# --------------------------------------------------
# EXISTING REPORT ENDPOINTS
# --------------------------------------------------

@router.get("/api/reports")
async def reports_endpoint():

    return get_report_availability()


@router.get("/api/reports/html")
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


@router.get("/api/reports/{report_name}")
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

@router.post("/api/audits/validate")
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

@router.post("/api/audits", status_code=202)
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

@router.get("/api/audits")
async def list_audits_endpoint():

    return {
        "audits": audit_service.list_audits(),
        "count": len(audit_service.list_audits()),
    }


# --------------------------------------------------
# AUDIT STATUS
# --------------------------------------------------

@router.get("/api/audits/{audit_id}")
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

@router.get("/api/audits/{audit_id}/results")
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


# --------------------------------------------------
# PER-AUDIT STAGE REPORTS
# --------------------------------------------------

@router.get("/api/audits/{audit_id}/reports")
async def list_audit_reports_endpoint(audit_id: str):

    try:

        return audit_service.list_stage_reports(audit_id)

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )


@router.get("/api/audits/{audit_id}/reports/html")
async def audit_html_report_endpoint(audit_id: str):

    try:

        report_path = audit_service.resolve_html_report(audit_id)

        return FileResponse(
            path=report_path,
            media_type="text/html",
            filename=f"modelaudit_report_{audit_id}.html",
            content_disposition_type="inline",
        )

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )


@router.get("/api/audits/{audit_id}/reports/{stage}")
async def audit_stage_report_endpoint(audit_id: str, stage: str):

    try:

        return {
            "status": "success",
            "audit_id": audit_id,
            "stage": stage,
            "data": audit_service.read_stage_report(audit_id, stage),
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
# FAILED AUDIT RECOVERY
# --------------------------------------------------

@router.post("/api/audits/{audit_id}/recover")
async def recover_audit_endpoint(audit_id: str):

    try:

        audit_service.get_audit(audit_id)

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )

    try:

        return {
            "status": "recovered",
            "message": "Audit reports verified and status recovered.",
            "audit": audit_service.recover_failed_audit(audit_id),
        }

    except (ValueError, FileNotFoundError) as exc:

        # Not failed, or its reports are missing/invalid:
        # the audit exists but cannot be recovered as it is.
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )


# --------------------------------------------------
# CANCEL AND DELETE
# --------------------------------------------------

@router.post("/api/audits/{audit_id}/cancel")
async def cancel_audit_endpoint(audit_id: str):

    try:

        audit = audit_service.cancel_audit(audit_id)

    except FileNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc),
        )

    except ValueError as exc:

        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )

    cancelled = audit.get("status") == "CANCELLED"

    return {
        "status": "cancelled" if cancelled else "cancelling",
        "message": (
            "Audit cancelled."
            if cancelled
            else "The audit stops after the current stage finishes."
        ),
        "audit": audit,
    }


@router.delete("/api/audits/{audit_id}")
async def delete_audit_endpoint(audit_id: str):

    try:

        deleted = audit_service.delete_audit(audit_id)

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

    except OSError as exc:

        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )

    return {
        "status": "deleted",
        "message": "Audit and its reports were deleted.",
        **deleted,
    }


# --------------------------------------------------
# APPLICATION
# --------------------------------------------------

def create_app():
    """
    Builds the FastAPI app from the current environment. Settings
    that shape the app itself (docs pages, CORS origins, logging) are
    read here, so a change needs a server restart.
    """

    setup_logging()

    docs = config.docs_enabled()

    application = FastAPI(
        title=APP_NAME,
        description=(
            "Local API for the ModelAudit model supply-chain "
            "auditing and evidence analysis platform."
        ),
        version=APP_VERSION,
        lifespan=lifespan,
        docs_url="/docs" if docs else None,
        redoc_url="/redoc" if docs else None,
        openapi_url="/openapi.json" if docs else None,
    )

    application.include_router(router)

    application.middleware("http")(auth_and_request_log)

    # Added last so it runs first: CORS headers are set even on
    # 401 responses, and preflight requests never reach the auth check.
    application.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins(),
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    return application


app = create_app()
