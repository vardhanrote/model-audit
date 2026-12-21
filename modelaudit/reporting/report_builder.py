import json
from pathlib import Path
from datetime import datetime, timezone


class ReportBuilder:

    def __init__(self, report_dir="reports"):
        self.report_dir = Path(report_dir)

    def load_json(self, filename):

        path = self.report_dir / filename

        if not path.exists():
            return None

        try:
            with open(path, "r", encoding="utf-8") as file:
                return json.load(file)

        except (json.JSONDecodeError, OSError):
            return None

    def load_source_reports(self):

        filenames = {
            "unified_risk": "unified_risk_assessment.json",
            "explainability": "explainability_report.json",
        }

        return {
            name: self.load_json(filename)
            for name, filename in filenames.items()
        }

    # --------------------------------------------------
    # OVERALL ASSESSMENT
    # --------------------------------------------------

    def extract_overall_assessment(self, unified, explainability):

        risk = unified.get("risk_assessment", {})
        explanation = explainability.get("overall_explanation", {})

        return {
            "risk_score": risk.get("overall_score"),
            "classification": risk.get("classification"),
            "evidence_coverage": risk.get("coverage_percentage"),
            "severity": explanation.get("severity"),
            "interpretation": explanation.get(
                "interpretation",
                "Interpretation unavailable."
            )
        }

    # --------------------------------------------------
    # COMPONENT SCORES
    # --------------------------------------------------

    def extract_component_scores(self, unified):

        risk = unified.get("risk_assessment", {})

        return risk.get("component_scores", {})

    # --------------------------------------------------
    # COMPONENT EXPLANATIONS
    # --------------------------------------------------

    def extract_explanations(self, explainability):

        return explainability.get(
            "component_explanations", []
        )

    # --------------------------------------------------
    # PRIMARY CANDIDATE EVIDENCE
    # --------------------------------------------------

    def extract_primary_evidence(self, unified, explainability):

        unified_evidence = unified.get("evidence", {})

        detailed_evidence = explainability.get(
            "evidence_analysis", {}
        )

        integrity = unified_evidence.get("integrity") or {}

        # Explicitly mark integrity evidence as available
        integrity["available"] = bool(integrity)

        static = detailed_evidence.get("static", {})

        activation = detailed_evidence.get("activation", {})

        behavioral = detailed_evidence.get("behavioral", {})

        triggers = detailed_evidence.get("triggers", {})

        return {

            "integrity": integrity,

            "static": {
                "available": static.get("available", False),
                "total_tensors": static.get("total_tensors", 0),
                "modified_tensor_count": static.get(
                    "modified_tensor_count", 0
                ),
                "modified_tensors": static.get(
                    "modified_tensors", []
                )
            },

            "activation": {
                "available": activation.get("available", False),
                "summary": activation.get("summary", {}),
                "layers_with_activation_changes": activation.get(
                    "layers_with_activation_changes", []
                )
            },

            "behavioral": {
                "available": behavioral.get("available", False),
                "summary": behavioral.get("summary", {}),
                "behavioral_difference_count": behavioral.get(
                    "different_response_count", 0
                ),
                "behavioral_differences": behavioral.get(
                    "response_differences", []
                )
            },

            "triggers": {
                "available": triggers.get("available", False),
                "summary": triggers.get("summary", {}),
                "trigger_details": triggers.get(
                    "trigger_details", []
                )
            }
        }

    # --------------------------------------------------
    # SUPPLEMENTARY EXPERIMENTS
    # --------------------------------------------------

    def extract_supplementary_experiments(self, unified):

        unified = unified or {}

        experiments = unified.get(
            "supplementary_experiments"
        ) or {}

        localization = experiments.get(
            "localization"
        ) or {}

        mitigation = experiments.get(
            "mitigation_validation"
        ) or {}

        return {

            "localization_experiment": {
                "available": bool(localization),
                "experiment": localization.get("experiment"),
                "summary": localization.get("summary") or {},
                "metrics": localization.get("metrics") or {},
                "note": localization.get(
                    "note",
                    "Separate controlled experiment."
                )
            },

            "mitigation_validation_experiment": {
                "available": bool(mitigation),
                "summary": mitigation,
                "note": (
                    "Evaluates the mitigated candidate separately "
                    "from the primary candidate."
                )
            },

            "separation_note": (
                "Localization and mitigation are supplementary "
                "controlled experiments. Their results are not "
                "included in the primary candidate risk score."
            )
        }

    # --------------------------------------------------
    # REPORT AVAILABILITY
    # --------------------------------------------------

    def extract_report_availability(self, unified):

        return {
            "available_reports": unified.get(
                "report_availability", {}
            ),
            "missing_reports": unified.get(
                "missing_reports", []
            )
        }

    # --------------------------------------------------
    # BUILD FINAL REPORT
    # --------------------------------------------------

    def build(self):

        reports = self.load_source_reports()

        unified = reports["unified_risk"]
        explainability = reports["explainability"]

        if unified is None:
            raise FileNotFoundError(
                "unified_risk_assessment.json not found."
            )

        if explainability is None:
            raise FileNotFoundError(
                "explainability_report.json not found. "
                "Run Stage 8 first."
            )

        report = {

            "report_metadata": {
                "project": "ModelAudit",
                "report_type": "Model Risk and Evidence Assessment",
                "generated_at": datetime.now(
                    timezone.utc
                ).isoformat(),
                "report_version": "1.1"
            },

            "overall_assessment":
                self.extract_overall_assessment(
                    unified,
                    explainability
                ),

            "component_scores":
                self.extract_component_scores(unified),

            "component_explanations":
                self.extract_explanations(explainability),

            "primary_candidate_evidence":
                self.extract_primary_evidence(
                    unified,
                    explainability
                ),

            "supplementary_experiments":
                self.extract_supplementary_experiments(
                    unified
                ),

            "report_availability":
                self.extract_report_availability(unified),

            "limitations": unified.get(
                "limitations",
                explainability.get(
                    "assessment_limitations", []
                )
            )
        }

        return report