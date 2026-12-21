import json
from pathlib import Path
from datetime import datetime, timezone

from modelaudit.cli import audit as run_ingestion_audit
from modelaudit.static.static_audit import run_static_audit
from modelaudit.activation.audit import run_activation_audit
from modelaudit.behavioral.audit import run_behavioral_audit
from modelaudit.triggers.audit import run_trigger_audit

from modelaudit.risk.engine import RiskAssessmentEngine
from modelaudit.explainability.engine import ExplainabilityEngine
from modelaudit.reporting.engine import ReportingEngine


class AuditCancelled(Exception):
    """
    Raised between stages when the audit was asked to stop.
    next_stage is the stage that will not run.
    """

    def __init__(self, next_stage):

        super().__init__(f"Audit cancelled before {next_stage}.")
        self.next_stage = next_stage


class AuditExecutor:
    """
    Executes a ModelAudit assessment using the existing analysis stages.

    Each execution writes to its own report directory.

    JSON reporting and explainability are currently required by the
    consolidated reporting pipeline. HTML generation is configurable.
    """

    def __init__(
        self,
        base_dir,
        candidate_dir,
        report_dir,
        modules=None,
        configuration=None,
    ):

        self.base_dir = Path(base_dir).resolve()
        self.candidate_dir = Path(candidate_dir).resolve()
        self.report_dir = Path(report_dir).resolve()

        self.modules = modules or {
            "integrity": True,
            "static": True,
            "activation": True,
            "behavioral": True,
            "triggers": True,
        }

        self.configuration = configuration or {
            "generate_html": True,
            "generate_json": True,
            "include_explainability": True,
            "run_supplementary_experiments": False,
        }

        self.report_dir.mkdir(parents=True, exist_ok=True)

    def save_json(self, filename, data):

        output = self.report_dir / filename

        output.write_text(
            json.dumps(
                data,
                indent=4,
                ensure_ascii=False,
                default=str,
            ),
            encoding="utf-8",
        )

        return output

    def update_progress(
        self,
        callback,
        stage,
        message,
        percentage,
    ):

        if callback:
            callback({
                "stage": stage,
                "message": message,
                "progress": percentage,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })

    @staticmethod
    def check_cancelled(should_cancel, next_stage):
        """
        Stages cannot be stopped halfway (they hold models in memory
        and write report files), so cancellation is checked only here,
        before each stage starts.
        """

        if should_cancel and should_cancel():
            raise AuditCancelled(next_stage)

    def validate_configuration(self):

        if not self.configuration.get("generate_json", True):
            raise ValueError(
                "JSON reporting is required internally by the current "
                "ModelAudit API and consolidated reporting pipeline."
            )

        if not self.configuration.get("include_explainability", True):
            raise ValueError(
                "Explainability cannot currently be disabled because "
                "the consolidated report depends on explainability evidence."
            )

        if self.configuration.get("run_supplementary_experiments", False):
            raise ValueError(
                "Supplementary experiments are not yet supported by "
                "the audit execution pipeline. They must be implemented "
                "as a separate controlled experiment workflow."
            )

    def run(self, progress_callback=None, should_cancel=None):
        """
        Runs every enabled stage in order.

        should_cancel: optional function returning True when the audit
        should stop. It is called before each stage; when it returns
        True, AuditCancelled is raised and no further stage runs.
        """

        results = {
            "status": "RUNNING",
            "base_model": str(self.base_dir),
            "candidate_model": str(self.candidate_dir),
            "report_dir": str(self.report_dir),
            "completed_stages": [],
            "skipped_stages": [],
            "started_at": datetime.now(timezone.utc).isoformat(),
            "configuration": self.configuration,
        }

        try:

            self.validate_configuration()

            # --------------------------------------------------
            # CPU RESOURCE CONTROL
            # --------------------------------------------------

            try:
                import torch
                torch.set_num_threads(2)
            except ImportError:
                pass

            # --------------------------------------------------
            # STAGE 1: INGESTION AND INTEGRITY
            # --------------------------------------------------

            self.check_cancelled(should_cancel, "INGESTION")

            self.update_progress(
                progress_callback,
                "INGESTION",
                "Inspecting checkpoint files and comparing tensor layouts.",
                5,
            )

            ingestion_report = run_ingestion_audit(
                self.base_dir,
                self.candidate_dir,
            )

            self.save_json(
                "base_self_check.json",
                ingestion_report,
            )

            results["completed_stages"].append("integrity")

            # --------------------------------------------------
            # STAGE 2: STATIC WEIGHT ANALYSIS
            # --------------------------------------------------

            if self.modules.get("static", True):

                self.check_cancelled(should_cancel, "STATIC_ANALYSIS")

                self.update_progress(
                    progress_callback,
                    "STATIC_ANALYSIS",
                    "Comparing model weights and analyzing tensor changes.",
                    15,
                )

                def static_progress(stage, message, percentage):

                    self.update_progress(
                        progress_callback,
                        stage,
                        message,
                        percentage
                    )

                run_static_audit(
                    base_dir=self.base_dir,
                    candidate_dir=self.candidate_dir,
                    output_path=self.report_dir / "static_analysis.json",
                    progress_callback=static_progress
                )

                results["completed_stages"].append("static")

            else:
                results["skipped_stages"].append("static")

            # --------------------------------------------------
            # STAGE 3: ACTIVATION ANALYSIS
            # --------------------------------------------------

            if self.modules.get("activation", True):

                self.check_cancelled(should_cancel, "ACTIVATION_ANALYSIS")

                self.update_progress(
                    progress_callback,
                    "ACTIVATION_ANALYSIS",
                    "Evaluating internal activation and representation drift.",
                    35,
                )

                run_activation_audit(
                    base_dir=str(self.base_dir),
                    candidate_dir=str(self.candidate_dir),
                    output_path=str(
                        self.report_dir / "activation_analysis.json"
                    ),
                )

                results["completed_stages"].append("activation")

            else:
                results["skipped_stages"].append("activation")

            # --------------------------------------------------
            # STAGE 4: BEHAVIORAL ANALYSIS
            # --------------------------------------------------

            if self.modules.get("behavioral", True):

                self.check_cancelled(should_cancel, "BEHAVIORAL_ANALYSIS")

                self.update_progress(
                    progress_callback,
                    "BEHAVIORAL_ANALYSIS",
                    "Evaluating behavioral differences between checkpoints.",
                    55,
                )

                run_behavioral_audit(
                    base_dir=str(self.base_dir),
                    candidate_dir=str(self.candidate_dir),
                    output_path=str(
                        self.report_dir / "behavioral_analysis.json"
                    ),
                )

                results["completed_stages"].append("behavioral")

            else:
                results["skipped_stages"].append("behavioral")

            # --------------------------------------------------
            # STAGE 5: TRIGGER ANALYSIS
            # --------------------------------------------------

            if self.modules.get("triggers", True):

                self.check_cancelled(should_cancel, "TRIGGER_ANALYSIS")

                self.update_progress(
                    progress_callback,
                    "TRIGGER_ANALYSIS",
                    "Evaluating controlled trigger and canary probes.",
                    70,
                )

                run_trigger_audit(
                    base_dir=str(self.base_dir),
                    candidate_dir=str(self.candidate_dir),
                    output_path=str(
                        self.report_dir / "trigger_analysis.json"
                    ),
                )

                results["completed_stages"].append("triggers")

            else:
                results["skipped_stages"].append("triggers")

            # --------------------------------------------------
            # STAGE 6: UNIFIED RISK ASSESSMENT
            # --------------------------------------------------

            self.check_cancelled(should_cancel, "RISK_ASSESSMENT")

            self.update_progress(
                progress_callback,
                "RISK_ASSESSMENT",
                "Aggregating available evidence and calculating risk.",
                82,
            )

            risk_engine = RiskAssessmentEngine(
                report_dir=self.report_dir
            )

            risk_result = risk_engine.run()

            self.save_json(
                "unified_risk_assessment.json",
                risk_result,
            )

            results["completed_stages"].append("risk_assessment")

            # --------------------------------------------------
            # STAGE 7: EXPLAINABILITY
            # --------------------------------------------------

            self.check_cancelled(should_cancel, "EXPLAINABILITY")

            self.update_progress(
                progress_callback,
                "EXPLAINABILITY",
                "Generating evidence explanations and limitations.",
                90,
            )

            explainability_engine = ExplainabilityEngine(
                report_dir=self.report_dir
            )

            explanation = explainability_engine.run()

            explainability_engine.save(explanation)

            results["completed_stages"].append("explainability")

            # --------------------------------------------------
            # STAGE 8: FINAL REPORTING
            # --------------------------------------------------

            self.check_cancelled(should_cancel, "REPORTING")

            self.update_progress(
                progress_callback,
                "REPORTING",
                "Building consolidated JSON and HTML reports.",
                96,
            )

            reporting_engine = ReportingEngine(
                report_dir=self.report_dir
            )

            reporting_result = reporting_engine.run()

            final_json = Path(reporting_result["json_path"])
            html_report = Path(reporting_result["html_path"])

            # JSON remains the canonical internal report.
            # HTML is optional.

            if not self.configuration.get("generate_html", True):

                if html_report.exists():
                    html_report.unlink()

                html_report_path = None

            else:

                html_report_path = str(html_report)

            results["completed_stages"].append("reporting")

            # --------------------------------------------------
            # COMPLETION
            # --------------------------------------------------

            results.update({
                "status": "COMPLETED",
                "completed_at": datetime.now(timezone.utc).isoformat(),
                "risk_assessment": risk_result.get(
                    "risk_assessment",
                    {},
                ),
                "final_report": str(final_json),
                "html_report": html_report_path,
            })

            self.update_progress(
                progress_callback,
                "COMPLETED",
                "Audit and report generation completed.",
                100,
            )

            return results

        except AuditCancelled:

            raise

        except Exception as error:

            results.update({
                "status": "FAILED",
                "error": str(error),
                "failed_at": datetime.now(timezone.utc).isoformat(),
            })

            raise RuntimeError(
                f"ModelAudit execution failed: {error}"
            ) from error