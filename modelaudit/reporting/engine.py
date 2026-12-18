import json
from pathlib import Path

from modelaudit.reporting.report_builder import ReportBuilder
from modelaudit.reporting.html_renderer import HTMLReportRenderer


class ReportingEngine:

    def __init__(self, report_dir="reports"):

        self.report_dir = Path(report_dir)

        self.builder = ReportBuilder(
            report_dir=report_dir
        )

    def run(self):

        print("\nModelAudit: Reporting System")
        print("=" * 60)

        print("\n[1/4] Collecting analysis reports...")

        report = self.builder.build()

        print("[2/4] Building consolidated report...")

        json_path = (
            self.report_dir / "final_modelaudit_report.json"
        )

        self.report_dir.mkdir(
            parents=True,
            exist_ok=True
        )

        with open(json_path, "w", encoding="utf-8") as file:

            json.dump(
                report,
                file,
                indent=4,
                ensure_ascii=False,
                default=str
            )

        print("[3/4] Generating HTML report...")

        renderer = HTMLReportRenderer(report)

        html_path = (
            self.report_dir / "final_modelaudit_report.html"
        )

        renderer.save(html_path)

        print("[4/4] Reporting completed.")

        return {
            "report": report,
            "json_path": str(json_path),
            "html_path": str(html_path)
        }

    @staticmethod
    def print_summary(result):

        report = result["report"]

        overall = report.get(
            "overall_assessment", {}
        )

        print("\n" + "=" * 60)
        print("MODELAUDIT FINAL REPORT")
        print("=" * 60)

        print(
            "Risk Score:",
            overall.get("risk_score")
        )

        print(
            "Classification:",
            overall.get("classification")
        )

        print(
            "Evidence Coverage:",
            overall.get("evidence_coverage")
        )

        print("\nREPORT FILES")
        print("-" * 60)

        print("JSON:", result["json_path"])
        print("HTML:", result["html_path"])

        print("\n" + "=" * 60)
        print("REPORT GENERATION SUCCESSFUL")
        print("=" * 60)