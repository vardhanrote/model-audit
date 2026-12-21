import json
import threading
import uuid

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from modelaudit.ingest.scan import inspect_files

from api.services.audit_executor import AuditExecutor


PROJECT_ROOT = Path(__file__).resolve().parents[2]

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


class AuditService:

    def __init__(self):

        self.executor = ThreadPoolExecutor(
            max_workers=1,
            thread_name_prefix="modelaudit",
        )

        self.lock = threading.Lock()
        self.metadata_lock = threading.RLock()
        self.active_audit_id = None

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
    def validate_checkpoint(path, label):

        if not path:
            raise ValueError(
                f"{label} checkpoint path is required."
            )

        directory = Path(path).expanduser()

        if not directory.exists():
            raise ValueError(
                f"{label} checkpoint directory does not exist: {directory}"
            )

        if not directory.is_dir():
            raise ValueError(
                f"{label} checkpoint path must be a directory."
            )

        directory = directory.resolve()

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

        validated = self.validate_audit_request(
            base_path,
            candidate_path,
            modules,
            configuration,
        )

        with self.lock:

            if self.active_audit_id is not None:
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

            try:
                self.executor.submit(
                    self._execute_audit,
                    audit_id,
                    validated,
                )
            except Exception:
                self.active_audit_id = None
                metadata["status"] = "FAILED"
                metadata["error"] = "Unable to queue audit execution."
                self.write_metadata(audit_id, metadata)
                raise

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

    def _execute_audit(self, audit_id, validated):

        metadata = self.read_metadata(audit_id)

        if metadata is None:
            with self.lock:
                self.active_audit_id = None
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
                )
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

        except Exception as error:

            metadata = self.read_metadata(audit_id) or metadata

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

        finally:

            with self.lock:
                if self.active_audit_id == audit_id:
                    self.active_audit_id = None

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

        return metadata

audit_service = AuditService()