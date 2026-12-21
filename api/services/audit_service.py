import json
import logging
import shutil
import threading
import time
import uuid

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from modelaudit.ingest.scan import inspect_files

from api import config
from api.logging_setup import get_logger, log_event
from api.services.audit_executor import AuditCancelled, AuditExecutor


PROJECT_ROOT = Path(__file__).resolve().parents[2]

logger = get_logger("audits")

AUDIT_RUNS_DIR = PROJECT_ROOT / "reports" / "audit_runs"

ALLOWED_MODULES = {
    "integrity",
    "static",
    "activation",
    "behavioral",
    "triggers",
}

# Stage name -> JSON report file written by AuditExecutor
# inside the audit's run directory.
STAGE_REPORTS = {
    "integrity": "base_self_check.json",
    "static": "static_analysis.json",
    "activation": "activation_analysis.json",
    "behavioral": "behavioral_analysis.json",
    "triggers": "trigger_analysis.json",
    "risk_assessment": "unified_risk_assessment.json",
    "explainability": "explainability_report.json",
    "final": "final_modelaudit_report.json",
}

HTML_REPORT_FILENAME = "final_modelaudit_report.html"

# Statuses that only make sense while this server process
# is executing the audit.
IN_PROGRESS_STATUSES = {"QUEUED", "RUNNING"}


def _folder_name(path):

    return Path(str(path)).name if path else None


def _enabled_modules(modules):

    return sorted(name for name, enabled in (modules or {}).items() if enabled)


class AuditService:

    def __init__(self):

        self.executor = ThreadPoolExecutor(
            max_workers=1,
            thread_name_prefix="modelaudit",
        )

        self.lock = threading.Lock()
        self.metadata_lock = threading.RLock()
        self.active_audit_id = None

        # audit_id -> threading.Event, set when a cancel is requested.
        # The executor checks it between stages.
        self.cancel_events = {}

        AUDIT_RUNS_DIR.mkdir(
            parents=True,
            exist_ok=True,
        )

    # --------------------------------------------------
    # UTILITIES
    # --------------------------------------------------

    @staticmethod
    def timestamp():

        return datetime.now(
            timezone.utc
        ).isoformat()

    @staticmethod
    def is_valid_audit_id(audit_id):

        # Audit ids are generated with uuid4. Rejecting anything
        # else keeps path segments like ".." out of file lookups.
        try:
            return str(uuid.UUID(str(audit_id))) == audit_id
        except ValueError:
            return False

    @staticmethod
    def audit_directory(audit_id):

        return AUDIT_RUNS_DIR / audit_id

    def metadata_path(self, audit_id):

        return self.audit_directory(audit_id) / "audit_metadata.json"

    def write_metadata(self, audit_id, metadata):

        with self.metadata_lock:

            directory = self.audit_directory(audit_id)
            directory.mkdir(parents=True, exist_ok=True)

            destination = self.metadata_path(audit_id)

            # Generate a unique temporary filename for every write.
            temporary = destination.with_name(
                f"audit_metadata_{uuid.uuid4().hex}.tmp"
            )

            try:

                temporary.write_text(
                    json.dumps(
                        metadata,
                        indent=4,
                        ensure_ascii=False,
                        default=str,
                    ),
                    encoding="utf-8",
                )

                # Atomic replacement.
                temporary.replace(destination)

            finally:

                # Clean up temporary files if writing fails.
                if temporary.exists():
                    temporary.unlink()

    def read_metadata(self, audit_id):

        path = self.metadata_path(audit_id)

        if not path.exists():
            return None

        try:
            return json.loads(
                path.read_text(encoding="utf-8")
            )
        except (OSError, json.JSONDecodeError):
            return None

    # --------------------------------------------------
    # CHECKPOINT VALIDATION
    # --------------------------------------------------

    @staticmethod
    def models_root():

        return config.models_dir().resolve()

    @classmethod
    def resolve_model_path(cls, path, label):
        """
        Turns a model folder name (or a path) into an absolute path and
        refuses anything outside the models directory. Relative values
        are taken from the models directory, so "base" means
        <models dir>/base. Symbolic links are followed first, so a link
        that points outside the models directory is refused too.
        """

        root = cls.models_root()

        directory = Path(str(path).strip()).expanduser()

        if not directory.is_absolute():
            directory = root / directory

        resolved = directory.resolve()

        if resolved == root or not resolved.is_relative_to(root):
            raise ValueError(
                f"{label} checkpoint must be a folder inside the "
                f"models directory ({root})."
            )

        return resolved

    @classmethod
    def validate_checkpoint(cls, path, label):

        if not path or not str(path).strip():
            raise ValueError(
                f"{label} checkpoint path is required."
            )

        directory = cls.resolve_model_path(path, label)

        if not directory.exists():
            raise ValueError(
                f"{label} checkpoint directory does not exist: {directory}"
            )

        if not directory.is_dir():
            raise ValueError(
                f"{label} checkpoint path must be a directory."
            )

        scan = inspect_files(directory)

        if scan["pickle_files_found"]:
            raise ValueError(
                f"{label} checkpoint contains pickle-based weight files. "
                "ModelAudit will not load these files. "
                "Use safetensors checkpoints instead."
            )

        if not scan["has_safetensors"]:
            raise ValueError(
                f"{label} checkpoint contains no safetensors weights."
            )

        safetensors_files = scan["safetensors_files"]

        if len(safetensors_files) != 1:
            raise ValueError(
                f"{label} checkpoint contains {len(safetensors_files)} "
                "safetensors files. The current static analysis stage "
                "requires exactly one safetensors file per checkpoint."
            )

        return {
            "path": str(directory),
            "safetensors_files": safetensors_files,
            "file_scan": scan,
        }

    def list_models(self):
        """
        The model folders the New Audit page can offer: every folder
        directly inside the models directory, with whether it can be
        audited and, if not, why.
        """

        root = self.models_root()

        models = []

        if root.is_dir():

            for child in sorted(
                root.iterdir(),
                key=lambda item: item.name.lower(),
            ):

                if child.name.startswith(".") or not child.is_dir():
                    continue

                try:
                    checkpoint = self.validate_checkpoint(child.name, "Model")
                except ValueError as exc:
                    models.append({
                        "name": child.name,
                        "usable": False,
                        "problem": str(exc),
                        "safetensors_files": [],
                    })
                    continue

                models.append({
                    "name": child.name,
                    "usable": True,
                    "problem": None,
                    "safetensors_files": checkpoint["safetensors_files"],
                })

        return {
            "models_dir": str(root),
            "exists": root.is_dir(),
            "models": models,
            "count": len(models),
        }

    def validate_audit_request(
        self,
        base_path,
        candidate_path,
        modules=None,
        configuration=None,
    ):

        base = self.validate_checkpoint(
            base_path,
            "Base",
        )

        candidate = self.validate_checkpoint(
            candidate_path,
            "Candidate",
        )

        if Path(base["path"]) == Path(candidate["path"]):
            raise ValueError(
                "Base and candidate checkpoints must use different directories."
            )

        selected_modules = modules or {
            "integrity": True,
            "static": True,
            "activation": True,
            "behavioral": True,
            "triggers": True,
        }

        unknown_modules = (
            set(selected_modules.keys()) - ALLOWED_MODULES
        )

        if unknown_modules:
            raise ValueError(
                f"Unknown analysis modules: {sorted(unknown_modules)}"
            )

        normalized_modules = {
            module: bool(selected_modules.get(module, False))
            for module in ALLOWED_MODULES
        }

        # Integrity is mandatory because it is the checkpoint
        # validation and structural compatibility foundation.
        normalized_modules["integrity"] = True

        # --------------------------------------------------
        # CONFIGURATION VALIDATION
        # --------------------------------------------------

        selected_configuration = configuration or {
            "generate_html": True,
            "generate_json": True,
            "include_explainability": True,
            "run_supplementary_experiments": False,
        }

        if not selected_configuration.get("generate_json", True):
            raise ValueError(
                "JSON reporting is required internally by the current "
                "ModelAudit API and consolidated reporting pipeline."
            )

        if not selected_configuration.get("include_explainability", True):
            raise ValueError(
                "Explainability cannot currently be disabled because "
                "the consolidated report depends on explainability evidence."
            )

        if selected_configuration.get(
            "run_supplementary_experiments",
            False,
        ):
            raise ValueError(
                "Supplementary experiments are not yet supported by "
                "the audit execution pipeline. They must be implemented "
                "as a separate controlled experiment workflow."
            )

        normalized_configuration = {
            "generate_html": bool(
                selected_configuration.get("generate_html", True)
            ),
            "generate_json": True,
            "include_explainability": True,
            "run_supplementary_experiments": False,
        }

        return {
            "base": base,
            "candidate": candidate,
            "modules": normalized_modules,
            "configuration": normalized_configuration,
        }

    # --------------------------------------------------
    # AUDIT EXECUTION
    # --------------------------------------------------

    def submit_audit(
        self,
        base_path,
        candidate_path,
        audit_name="ModelAudit Assessment",
        modules=None,
        configuration=None,
    ):

        try:

            validated = self.validate_audit_request(
                base_path,
                candidate_path,
                modules,
                configuration,
            )

        except ValueError as exc:

            log_event(
                logger,
                "audit.rejected",
                level=logging.WARNING,
                reason=str(exc),
            )
            raise

        with self.lock:

            if self.active_audit_id is not None:
                log_event(
                    logger,
                    "audit.rejected",
                    level=logging.WARNING,
                    reason="another audit is running",
                    active_audit_id=self.active_audit_id,
                )
                raise RuntimeError(
                    "Another audit is currently running. "
                    "Wait for it to finish before starting a new audit."
                )

            audit_id = str(uuid.uuid4())

            report_dir = self.audit_directory(audit_id)
            report_dir.mkdir(parents=True, exist_ok=False)

            metadata = {
                "audit_id": audit_id,
                "audit_name": audit_name,
                "status": "QUEUED",
                "progress": 0,
                "stage": "QUEUED",
                "message": "Audit queued for execution.",
                "created_at": self.timestamp(),
                "started_at": None,
                "completed_at": None,
                "base_path": validated["base"]["path"],
                "candidate_path": validated["candidate"]["path"],
                "modules": validated["modules"],
                "configuration": validated["configuration"],
                "report_directory": str(report_dir),
                "completed_stages": [],
                "skipped_stages": [],
                "error": None,
                "result": None,
            }

            self.write_metadata(
                audit_id,
                metadata,
            )

            self.active_audit_id = audit_id
            self.cancel_events[audit_id] = threading.Event()

            try:
                self.executor.submit(
                    self._execute_audit,
                    audit_id,
                    validated,
                )
            except Exception:
                self.active_audit_id = None
                self.cancel_events.pop(audit_id, None)
                metadata["status"] = "FAILED"
                metadata["error"] = "Unable to queue audit execution."
                self.write_metadata(audit_id, metadata)
                log_event(
                    logger,
                    "audit.failed",
                    level=logging.ERROR,
                    audit_id=audit_id,
                    error=metadata["error"],
                )
                raise

        log_event(
            logger,
            "audit.submitted",
            audit_id=audit_id,
            name=audit_name,
            base=_folder_name(metadata["base_path"]),
            candidate=_folder_name(metadata["candidate_path"]),
            modules=_enabled_modules(metadata["modules"]),
        )

        return metadata

    def _update_progress(self, audit_id, update):

        with self.metadata_lock:

            metadata = self.read_metadata(audit_id)

            if metadata is None:
                return

            # Do not allow late progress callbacks to modify
            # an already completed or failed audit.
            if metadata.get("status") != "RUNNING":
                return

            previous_stage = metadata.get("stage")

            metadata.update({

                "stage": update.get(
                    "stage",
                    metadata.get("stage")
                ),

                "message": update.get(
                    "message",
                    metadata.get("message")
                ),

                "progress": update.get(
                    "progress",
                    metadata.get("progress")
                ),

                "updated_at": update.get(
                    "updated_at",
                    self.timestamp()
                ),

            })

            self.write_metadata(
                audit_id,
                metadata,
            )

        if metadata.get("stage") != previous_stage:
            log_event(
                logger,
                "audit.stage",
                audit_id=audit_id,
                stage=metadata.get("stage"),
                progress=metadata.get("progress"),
            )

    def _execute_audit(self, audit_id, validated):

        cancel_event = self.cancel_events.get(audit_id) or threading.Event()

        with self.metadata_lock:

            metadata = self.read_metadata(audit_id)

            # Missing, or cancelled while it waited in the queue.
            if (
                metadata is None
                or metadata.get("status") != "QUEUED"
                or cancel_event.is_set()
            ):
                with self.lock:
                    if self.active_audit_id == audit_id:
                        self.active_audit_id = None
                    self.cancel_events.pop(audit_id, None)
                return

            metadata.update({
                "status": "RUNNING",
                "stage": "INITIALIZING",
                "message": "Initializing audit execution.",
                "started_at": self.timestamp(),
            })

            self.write_metadata(
                audit_id,
                metadata,
            )

        log_event(logger, "audit.started", audit_id=audit_id)

        started = time.monotonic()

        try:

            report_dir = self.audit_directory(audit_id)

            executor = AuditExecutor(
                base_dir=metadata["base_path"],
                candidate_dir=metadata["candidate_path"],
                report_dir=report_dir,
                modules=metadata["modules"],
                configuration=metadata.get("configuration", {}),
            )

            result = executor.run(
                progress_callback=lambda update: self._update_progress(
                    audit_id,
                    update,
                ),
                should_cancel=cancel_event.is_set,
            )

            metadata = self.read_metadata(audit_id) or metadata

            metadata.update({
                "status": "COMPLETED",
                "stage": "COMPLETED",
                "message": "Audit completed successfully.",
                "progress": 100,
                "completed_at": self.timestamp(),
                "completed_stages": result.get("completed_stages", []),
                "skipped_stages": result.get("skipped_stages", []),
                "result": result,
                "error": None,
            })

            self.write_metadata(
                audit_id,
                metadata,
            )

            risk = result.get("risk_assessment") or {}

            log_event(
                logger,
                "audit.completed",
                audit_id=audit_id,
                duration_s=round(time.monotonic() - started, 1),
                risk_score=risk.get("overall_score"),
                classification=risk.get("classification"),
                skipped=result.get("skipped_stages", []),
            )

        except AuditCancelled as cancelled:

            with self.metadata_lock:

                metadata = self.read_metadata(audit_id) or metadata

                metadata.update({
                    "status": "CANCELLED",
                    "stage": "CANCELLED",
                    "message": (
                        "Audit cancelled before the "
                        f"{cancelled.next_stage.replace('_', ' ').lower()} "
                        "stage."
                    ),
                    "cancelled_at": self.timestamp(),
                    "cancel_requested": True,
                    "error": None,
                })

                self.write_metadata(
                    audit_id,
                    metadata,
                )

            log_event(
                logger,
                "audit.cancelled",
                audit_id=audit_id,
                before_stage=cancelled.next_stage,
                duration_s=round(time.monotonic() - started, 1),
            )

        except Exception as error:

            metadata = self.read_metadata(audit_id) or metadata
            failed_stage = metadata.get("stage")

            metadata.update({
                "status": "FAILED",
                "stage": "FAILED",
                "message": "Audit execution failed.",
                "error": str(error),
                "failed_at": self.timestamp(),
            })

            self.write_metadata(
                audit_id,
                metadata,
            )

            log_event(
                logger,
                "audit.failed",
                level=logging.ERROR,
                exc_info=error,
                audit_id=audit_id,
                stage=failed_stage,
                progress=metadata.get("progress"),
                error=str(error),
                duration_s=round(time.monotonic() - started, 1),
            )

        finally:

            with self.lock:
                if self.active_audit_id == audit_id:
                    self.active_audit_id = None
                self.cancel_events.pop(audit_id, None)

    # --------------------------------------------------
    # AUDIT RETRIEVAL
    # --------------------------------------------------

    def get_audit(self, audit_id):

        if not self.is_valid_audit_id(audit_id):
            raise FileNotFoundError(
                f"Audit '{audit_id}' was not found."
            )

        metadata = self.read_metadata(audit_id)

        if metadata is None:
            raise FileNotFoundError(
                f"Audit '{audit_id}' was not found."
            )

        return metadata

    def list_audits(self):

        audits = []

        for directory in AUDIT_RUNS_DIR.iterdir():

            if not directory.is_dir():
                continue

            metadata = self.read_metadata(
                directory.name
            )

            if metadata:
                audits.append(metadata)

        audits.sort(
            key=lambda item: item.get("created_at", ""),
            reverse=True,
        )

        return audits

    def get_audit_results(self, audit_id):

        metadata = self.get_audit(audit_id)

        if metadata["status"] != "COMPLETED":
            raise RuntimeError(
                "Audit results are available only after successful completion."
            )

        report_path = (
            self.audit_directory(audit_id)
            / "final_modelaudit_report.json"
        )

        if not report_path.exists():
            raise FileNotFoundError(
                "Final consolidated report was not generated."
            )

        return json.loads(
            report_path.read_text(encoding="utf-8")
        )

    # --------------------------------------------------
    # CANCEL AND DELETE
    # --------------------------------------------------

    def cancel_audit(self, audit_id):
        """
        Stops a queued or running audit.

        A queued audit is cancelled at once. A running audit finishes
        the stage it is in (stages cannot be interrupted safely while
        they hold a model in memory) and stops before the next one;
        until then it stays RUNNING with cancel_requested set.
        """

        self.get_audit(audit_id)

        with self.lock, self.metadata_lock:

            metadata = self.read_metadata(audit_id)

            if metadata is None:
                raise FileNotFoundError(
                    f"Audit '{audit_id}' was not found."
                )

            status = metadata.get("status")

            if status not in IN_PROGRESS_STATUSES:
                raise ValueError(
                    f"Only queued or running audits can be cancelled. "
                    f"This audit is {str(status).lower()}."
                )

            event = self.cancel_events.get(audit_id)

            if event is not None:
                event.set()

            owned_here = audit_id == self.active_audit_id

            if status == "QUEUED" or not owned_here:

                # Not started yet, or left over from an earlier server
                # process with no worker behind it: stop it right away.
                metadata.update({
                    "status": "CANCELLED",
                    "stage": "CANCELLED",
                    "message": "Audit cancelled before it started."
                    if status == "QUEUED"
                    else "Audit cancelled.",
                    "cancel_requested": True,
                    "cancelled_at": self.timestamp(),
                })

                if not owned_here:
                    self.cancel_events.pop(audit_id, None)

            else:

                metadata.update({
                    "cancel_requested": True,
                    "message": (
                        "Cancelling: the audit stops after the "
                        "current stage finishes."
                    ),
                })

            self.write_metadata(audit_id, metadata)

        log_event(
            logger,
            "audit.cancel_requested",
            audit_id=audit_id,
            status=status,
            stage=metadata.get("stage"),
        )

        return metadata

    def delete_audit(self, audit_id):
        """
        Removes an audit's run folder (metadata and every report).
        Queued or running audits must be cancelled first.
        """

        self.get_audit(audit_id)

        with self.lock, self.metadata_lock:

            metadata = self.read_metadata(audit_id) or {}

            if (
                audit_id == self.active_audit_id
                or metadata.get("status") in IN_PROGRESS_STATUSES
            ):
                raise RuntimeError(
                    "This audit is still queued or running. "
                    "Cancel it and wait for it to stop before deleting it."
                )

            runs_root = Path(AUDIT_RUNS_DIR).resolve()
            directory = self.audit_directory(audit_id).resolve()

            # The id is a validated UUID, so this always holds;
            # checked anyway because rmtree cannot be undone.
            if directory.parent != runs_root:
                raise FileNotFoundError(
                    f"Audit '{audit_id}' was not found."
                )

            try:
                shutil.rmtree(directory)
            except OSError as exc:
                log_event(
                    logger,
                    "audit.delete_failed",
                    level=logging.ERROR,
                    audit_id=audit_id,
                    error=str(exc),
                )
                raise OSError(
                    "Could not delete every file of this audit. "
                    "Close any open report files and try again."
                ) from exc

            self.cancel_events.pop(audit_id, None)

        log_event(
            logger,
            "audit.deleted",
            audit_id=audit_id,
            name=metadata.get("audit_name"),
            status=metadata.get("status"),
        )

        return {
            "audit_id": audit_id,
            "audit_name": metadata.get("audit_name"),
        }

    # --------------------------------------------------
    # PER-AUDIT STAGE REPORTS
    # --------------------------------------------------

    def list_stage_reports(self, audit_id):

        metadata = self.get_audit(audit_id)

        report_dir = self.audit_directory(audit_id)

        stages = []

        for stage, filename in STAGE_REPORTS.items():

            stages.append({
                "stage": stage,
                "filename": filename,
                "available": (report_dir / filename).is_file(),
            })

        return {
            "audit_id": audit_id,
            "status": metadata.get("status"),
            "stages": stages,
            "html_available": (
                report_dir / HTML_REPORT_FILENAME
            ).is_file(),
        }

    def read_stage_report(self, audit_id, stage):

        self.get_audit(audit_id)

        if stage not in STAGE_REPORTS:
            raise ValueError(
                f"Unknown report stage '{stage}'. "
                f"Valid stages: {sorted(STAGE_REPORTS)}"
            )

        report_path = (
            self.audit_directory(audit_id) / STAGE_REPORTS[stage]
        )

        if not report_path.is_file():
            raise FileNotFoundError(
                f"The '{stage}' report is not available for this audit."
            )

        try:
            return json.loads(
                report_path.read_text(encoding="utf-8")
            )
        except json.JSONDecodeError as exc:
            raise RuntimeError(
                f"The '{stage}' report contains invalid JSON."
            ) from exc

    def resolve_html_report(self, audit_id):

        self.get_audit(audit_id)

        report_path = (
            self.audit_directory(audit_id) / HTML_REPORT_FILENAME
        )

        if not report_path.is_file():
            raise FileNotFoundError(
                "The HTML report is not available for this audit."
            )

        return report_path

    # --------------------------------------------------
    # STARTUP CLEANUP
    # --------------------------------------------------

    def has_recoverable_reports(self, audit_id):

        report_dir = self.audit_directory(audit_id)

        return all(
            (report_dir / STAGE_REPORTS[stage]).is_file()
            for stage in (
                "integrity",
                "risk_assessment",
                "explainability",
                "final",
            )
        )

    def mark_interrupted_audits(self):
        """
        Mark audits left QUEUED or RUNNING by a previous server
        process as FAILED. Their worker thread no longer exists,
        so they would otherwise stay "running" forever.

        Audits whose core reports were already written are flagged
        as recoverable; recover_failed_audit() can then restore them.
        """

        interrupted = []

        with self.lock, self.metadata_lock:

            for metadata in self.list_audits():

                audit_id = metadata.get("audit_id")

                if metadata.get("status") not in IN_PROGRESS_STATUSES:
                    continue

                if audit_id == self.active_audit_id:
                    continue

                if not self.is_valid_audit_id(audit_id):
                    continue

                if metadata.get("cancel_requested"):

                    # It was being cancelled anyway.
                    metadata.update({
                        "status": "CANCELLED",
                        "stage": "CANCELLED",
                        "message": "Audit cancelled (the server restarted).",
                        "cancelled_at": self.timestamp(),
                    })

                    self.write_metadata(audit_id, metadata)

                    interrupted.append({
                        "audit_id": audit_id,
                        "recoverable": False,
                    })

                    continue

                recoverable = self.has_recoverable_reports(audit_id)

                metadata.update({
                    "status": "FAILED",
                    "stage": "FAILED",
                    "message": (
                        "Audit was interrupted by a server restart."
                        + (
                            " Reports were found; it can be recovered."
                            if recoverable
                            else ""
                        )
                    ),
                    "error": (
                        "Server restarted while the audit was "
                        f"{metadata.get('status', 'RUNNING').lower()}."
                    ),
                    "failed_at": self.timestamp(),
                    "interrupted": True,
                    "recoverable": recoverable,
                })

                self.write_metadata(audit_id, metadata)

                interrupted.append({
                    "audit_id": audit_id,
                    "recoverable": recoverable,
                })

        for item in interrupted:
            log_event(
                logger,
                "audit.interrupted",
                level=logging.WARNING,
                **item,
            )

        return interrupted

    # --------------------------------------------------
    # FAILED AUDIT RECOVERY
    # --------------------------------------------------

    def recover_failed_audit(self, audit_id):

        metadata = self.get_audit(audit_id)

        if metadata.get("status") != "FAILED":
            raise ValueError(
                "Only failed audits can be recovered."
            )

        report_dir = self.audit_directory(audit_id)

        # --------------------------------------------------
        # VERIFY REQUIRED REPORTS
        # --------------------------------------------------

        required_reports = [
            "base_self_check.json",
            "unified_risk_assessment.json",
            "explainability_report.json",
            "final_modelaudit_report.json",
        ]

        for filename in required_reports:

            report_path = report_dir / filename

            if not report_path.exists():
                raise FileNotFoundError(
                    f"Cannot recover audit. Missing report: {filename}"
                )

        # --------------------------------------------------
        # VERIFY CONSOLIDATED REPORT
        # --------------------------------------------------

        final_report_path = (
            report_dir / "final_modelaudit_report.json"
        )

        with final_report_path.open(
            "r",
            encoding="utf-8",
        ) as file:

            final_report = json.load(file)

        if not isinstance(final_report, dict):
            raise ValueError(
                "Final report has an invalid structure."
            )

        overall = final_report.get(
            "overall_assessment"
        )

        if not isinstance(overall, dict):
            raise ValueError(
                "Final report is missing overall assessment."
            )

        if not isinstance(overall.get("risk_score"), (int, float)):
            raise ValueError(
                "Final report contains an invalid risk score."
            )

        if not isinstance(overall.get("classification"), str):
            raise ValueError(
                "Final report contains an invalid classification."
            )

        # --------------------------------------------------
        # VERIFY HTML REPORT WHEN REQUESTED
        # --------------------------------------------------

        configuration = metadata.get(
            "configuration",
            {},
        )

        html_report_path = report_dir / "final_modelaudit_report.html"

        if configuration.get("generate_html", True):

            if not html_report_path.exists():
                raise FileNotFoundError(
                    "HTML report was requested but is missing."
                )

        else:
            html_report_path = None

        # --------------------------------------------------
        # RECONSTRUCT COMPLETED STAGES
        # --------------------------------------------------

        modules = metadata.get("modules", {})

        completed_stages = ["integrity"]

        skipped_stages = []

        module_reports = {
            "static": "static_analysis.json",
            "activation": "activation_analysis.json",
            "behavioral": "behavioral_analysis.json",
            "triggers": "trigger_analysis.json",
        }

        for module, filename in module_reports.items():

            if modules.get(module, False):

                if not (report_dir / filename).exists():
                    raise FileNotFoundError(
                        f"Cannot recover audit. Missing "
                        f"{module} report: {filename}"
                    )

                completed_stages.append(module)

            else:
                skipped_stages.append(module)

        completed_stages.extend([
            "risk_assessment",
            "explainability",
            "reporting",
        ])

        # --------------------------------------------------
        # RECONSTRUCT EXECUTOR RESULT
        # --------------------------------------------------

        risk_assessment = {
            "overall_score": overall.get("risk_score", 0.0),
            "classification": overall.get("classification"),
            "coverage_percentage": overall.get(
                "evidence_coverage",
                0.0,
            ),
            "component_scores": final_report.get(
                "component_scores",
                {},
            ),
        }

        result = {
            "status": "COMPLETED",
            "base_model": metadata["base_path"],
            "candidate_model": metadata["candidate_path"],
            "report_dir": str(report_dir),
            "completed_stages": completed_stages,
            "skipped_stages": skipped_stages,
            "started_at": metadata.get("started_at"),
            "completed_at": self.timestamp(),
            "configuration": configuration,
            "risk_assessment": risk_assessment,
            "final_report": str(final_report_path),
            "html_report": (
                str(html_report_path)
                if html_report_path
                else None
            ),
            "recovered": True,
        }

        # --------------------------------------------------
        # UPDATE AUDIT METADATA
        # --------------------------------------------------

        metadata.update({
            "status": "COMPLETED",
            "progress": 100,
            "stage": "COMPLETED",
            "message": (
                "Audit reports verified and execution status "
                "successfully recovered."
            ),
            "completed_at": result["completed_at"],
            "completed_stages": completed_stages,
            "skipped_stages": skipped_stages,
            "result": result,
            "error": None,
            "recovered": True,
            "recovered_at": self.timestamp(),
        })

        metadata.pop("failed_at", None)
        metadata.pop("recoverable", None)

        self.write_metadata(
            audit_id,
            metadata,
        )

        log_event(logger, "audit.recovered", audit_id=audit_id)

        return metadata

audit_service = AuditService()