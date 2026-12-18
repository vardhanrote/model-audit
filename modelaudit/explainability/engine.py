import json

from pathlib import Path
from datetime import datetime, timezone

from modelaudit.explainability.evidence_analyzer import EvidenceAnalyzer
from modelaudit.explainability.explanations import ExplanationGenerator


class ExplainabilityEngine:

    def __init__(self, report_dir="reports"):

        self.report_dir = Path(report_dir)

        self.analyzer = None
        self.generator = ExplanationGenerator()

    def load_unified_report(self):

        path = self.report_dir / "unified_risk_assessment.json"

        if not path.exists():
            raise FileNotFoundError(
                "Run Stage 7 risk assessment before Stage 8."
            )

        with open(path, "r", encoding="utf-8") as file:
            return json.load(file)

    def run(self):

        unified = self.load_unified_report()

        self.analyzer = EvidenceAnalyzer(
            unified,
            self.report_dir
        )

        evidence = self.analyzer.analyze_all()

        risk = unified.get("risk_assessment", {})

        scores = risk.get("component_scores", {})

        component_explanations = (
            self.generator.generate_component_explanations(
                scores,
                evidence
            )
        )

        overall_explanation = (
            self.generator.generate_overall_explanation(
                risk.get("overall_score"),
                risk.get("classification"),
                risk.get("coverage_percentage", 0)
            )
        )

        result = {

            "project": "ModelAudit",

            "report_type": "Explainability and Evidence Analysis",

            "created_at_utc": datetime.now(
                timezone.utc
            ).isoformat(),

            "overall_explanation": overall_explanation,

            "component_explanations": component_explanations,

            "evidence_analysis": evidence,

            "assessment_limitations": [

                "Explanations are generated from available audit evidence.",

                "Heuristic risk scores are not calibrated probabilities.",

                "Absence of detected anomalies does not prove model safety.",

                "Activation thresholds require further empirical validation.",

                "Behavioral similarity does not establish safe behavior.",

                "Trigger testing covers only the evaluated canary patterns."

            ]

        }

        return result

    def save(self, result):

        output_path = (
            self.report_dir / "explainability_report.json"
        )

        self.report_dir.mkdir(
            parents=True,
            exist_ok=True
        )

        with open(output_path, "w", encoding="utf-8") as file:

            json.dump(
                result,
                file,
                indent=4
            )

        return output_path