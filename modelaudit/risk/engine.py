from datetime import datetime, timezone

from modelaudit.risk.report_loader import ReportLoader
from modelaudit.risk.evidence_extractor import EvidenceExtractor
from modelaudit.risk.scoring import RiskScorer
from modelaudit.risk.classification import RiskClassifier


class RiskAssessmentEngine:

    CORE_REPORTS = [
        "base_self_check.json",
        "static_analysis.json",
        "activation_analysis.json",
        "behavioral_analysis.json",
        "trigger_analysis.json"
    ]

    def __init__(self, report_dir="reports"):

        self.loader = ReportLoader(report_dir)
        self.scorer = RiskScorer()
        self.classifier = RiskClassifier()

    def run(self):

        reports = self.loader.load_all(
            self.CORE_REPORTS
        )

        extractor = EvidenceExtractor(reports)

        evidence = extractor.extract_all()

        scoring = self.scorer.calculate(evidence)

        classification = self.classifier.classify(
            scoring["overall_score"]
        )

        missing_reports = [
            name
            for name, result in reports.items()
            if not result["available"]
        ]

        # Supplementary experiments.
        localization = self.loader.load(
            "localization_analysis.json"
        )

        mitigation = self.loader.load(
            "mitigation_behavior_validation.json"
        )

        localization_data = None

        if localization["available"]:

            data = localization["data"]

            localization_data = {
                "experiment": data.get("experiment"),
                "summary": data.get("summary"),
                "metrics": data.get("metrics"),
                "note": (
                    "Separate controlled experiment. "
                    "Not included in candidate risk score."
                )
            }

        mitigation_data = None

        if mitigation["available"]:

            mitigation_data = mitigation["data"].get(
                "summary"
            )

        result = {

            "project": "ModelAudit",

            "assessment_type": "Unified Model Risk Assessment",

            "created_at_utc": datetime.now(
                timezone.utc
            ).isoformat(),

            "risk_assessment": {

                "overall_score": scoring["overall_score"],

                "classification": classification,

                "coverage_percentage": (
                    scoring["coverage_percentage"]
                ),

                "component_scores": (
                    scoring["component_scores"]
                )
            },

            "evidence": evidence,

            "supplementary_experiments": {

                "localization": localization_data,

                "mitigation_validation": mitigation_data

            },

            "report_availability": {

                name: result["available"]
                for name, result in reports.items()

            },

            "missing_reports": missing_reports,

            "limitations": [

                "Risk scores are heuristic and not calibrated probabilities.",

                "A low score does not establish that a model is safe.",

                "Trigger analysis uses a limited set of controlled canaries.",

                "Behavioral similarity does not establish behavioral safety.",

                "The base model itself may produce unsafe responses.",

                "Localization and mitigation experiments use separate candidates.",

                "The current benchmark is limited in size and diversity."

            ]

        }

        return result