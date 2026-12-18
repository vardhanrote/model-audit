import html
import json
from pathlib import Path


class HTMLReportRenderer:

    def __init__(self, report):
        self.report = report

    @staticmethod
    def safe(value):

        if value is None:
            return "Not available"

        if isinstance(value, (dict, list)):
            return html.escape(
                json.dumps(value, indent=2, ensure_ascii=False)
            )

        return html.escape(str(value))

    def render(self):

        metadata = self.report.get("report_metadata", {})
        overall = self.report.get("overall_assessment", {})

        score = overall.get("risk_score")
        classification = overall.get("classification", "UNKNOWN")
        coverage = overall.get("evidence_coverage")

        score_text = self.safe(score)
        coverage_text = self.safe(coverage)

        explanations = self.report.get(
            "component_explanations", []
        )

        component_cards = ""

        for item in explanations:

            if not isinstance(item, dict):
                continue

            component = self.safe(
                item.get("component", "Unknown")
            )

            component_score = self.safe(item.get("score"))
            severity = self.safe(item.get("severity"))
            description = self.safe(item.get("description"))
            interpretation = self.safe(
                item.get("interpretation")
            )

            component_cards += f"""
            <div class="card">
                <h3>{component}</h3>
                <div class="metrics">
                    <span>Score: {component_score}</span>
                    <span>Severity: {severity}</span>
                </div>
                <p>{description}</p>
                <p class="interpretation">{interpretation}</p>
            </div>
            """

        evidence = self.report.get(
            "primary_candidate_evidence", {}
        )

        static = evidence.get("static", {})
        activation = evidence.get("activation", {})
        behavioral = evidence.get("behavioral", {})
        triggers = evidence.get("triggers", {})

        static_count = static.get("modified_tensor_count", 0)

        activation_count = len(
            activation.get(
                "layers_with_activation_changes", []
            )
        )

        behavioral_count = behavioral.get(
            "behavioral_difference_count", 0
        )

        trigger_summary = triggers.get("summary", {})

        trigger_count = trigger_summary.get(
            "trigger_signals_detected", 0
        )

        integrity = evidence.get("integrity", {})

        integrity_compatibility = {}

        if isinstance(integrity, dict):
            integrity_compatibility = integrity.get(
                "tensor_compatibility", {}
            )

        exact_layout = integrity.get(
            "exact_layout_match",
            "Not available"
        )

        supplementary = self.report.get(
            "supplementary_experiments", {}
        )

        localization = supplementary.get(
            "localization_experiment", {}
        )

        mitigation = supplementary.get(
            "mitigation_validation_experiment", {}
        )

        limitations = self.report.get("limitations", [])

        limitation_html = ""

        for limitation in limitations:

            limitation_html += (
                f"<li>{self.safe(limitation)}</li>"
            )

        if not limitation_html:
            limitation_html = (
                "<li>No limitations were supplied in the source report.</li>"
            )

        supplementary_html = f"""
        <div class="card">
            <h3>Layer Localization Experiment</h3>
            <p>Available: {self.safe(localization.get("available"))}</p>
            <pre>{self.safe(localization.get("metrics", {}))}</pre>
            <p class="note">
                This is a separate controlled experiment and is not
                automatically part of the primary candidate score.
            </p>
        </div>

        <div class="card">
            <h3>Mitigation Validation Experiment</h3>
            <p>Available: {self.safe(mitigation.get("available"))}</p>
            <pre>{self.safe(mitigation.get("summary", {}))}</pre>
            <p class="note">
                This experiment evaluates the mitigated candidate
                separately from the primary candidate.
            </p>
        </div>
        """

        interpretation = self.safe(
            overall.get("interpretation")
        )

        generated_at = self.safe(
            metadata.get("generated_at")
        )

        report_version = self.safe(
            metadata.get("report_version")
        )

        project_name = self.safe(
            metadata.get("project", "ModelAudit")
        )

        return f"""
<!DOCTYPE html>
<html lang="en">

<head>

<meta charset="UTF-8">

<meta name="viewport"
      content="width=device-width, initial-scale=1.0">

<title>ModelAudit Risk Assessment</title>

<style>

* {{
    box-sizing: border-box;
}}

body {{
    margin: 0;
    font-family: Arial, sans-serif;
    background: #f4f6f9;
    color: #202938;
    line-height: 1.6;
}}

header {{
    background: #202938;
    color: white;
    padding: 35px 8%;
}}

header h1 {{
    margin: 0;
    font-size: 30px;
}}

header p {{
    color: #cbd5e1;
}}

main {{
    max-width: 1150px;
    margin: 35px auto;
    padding: 0 25px;
}}

section {{
    margin-bottom: 35px;
}}

h2 {{
    border-bottom: 2px solid #e0e5ec;
    padding-bottom: 10px;
    color: #202938;
}}

.overview {{
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 18px;
}}

.metric-box {{
    background: white;
    border-radius: 10px;
    padding: 22px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}}

.metric-box h3 {{
    margin: 0;
    font-size: 14px;
    color: #64748b;
}}

.metric-box p {{
    margin: 10px 0 0;
    font-size: 25px;
    font-weight: bold;
}}

.card {{
    background: white;
    padding: 22px;
    margin: 15px 0;
    border-radius: 10px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}}

.card h3 {{
    margin-top: 0;
}}

.metrics {{
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 12px;
}}

.metrics span {{
    background: #edf2f7;
    padding: 5px 12px;
    border-radius: 5px;
    font-size: 13px;
}}

.interpretation {{
    color: #475569;
}}

pre {{
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: #f1f5f9;
    padding: 14px;
    border-radius: 6px;
    font-size: 12px;
}}

.note {{
    color: #64748b;
    font-size: 13px;
}}

.warning {{
    background: #fff7ed;
    border-left: 5px solid #f59e0b;
    padding: 18px;
    border-radius: 6px;
}}

footer {{
    text-align: center;
    padding: 25px;
    color: #64748b;
    font-size: 13px;
}}

@media print {{
    body {{
        background: white;
    }}

    .card, .metric-box {{
        box-shadow: none;
        border: 1px solid #ddd;
        break-inside: avoid;
    }}
}}

</style>

</head>

<body>

<header>

    <h1>{project_name}</h1>

    <p>Model Risk and Evidence Assessment</p>

    <p>Generated: {generated_at}</p>

</header>

<main>

<section>

    <h2>Executive Summary</h2>

    <div class="overview">

        <div class="metric-box">
            <h3>Overall Risk Score</h3>
            <p>{score_text}</p>
        </div>

        <div class="metric-box">
            <h3>Classification</h3>
            <p>{self.safe(classification)}</p>
        </div>

        <div class="metric-box">
            <h3>Evidence Coverage</h3>
            <p>{coverage_text}</p>
        </div>

        <div class="metric-box">
            <h3>Tensor Layout Match</h3>
            <p>{self.safe(exact_layout)}</p>
        </div>

    </div>

    <div class="card">
        <h3>Assessment Interpretation</h3>
        <p>{interpretation}</p>
    </div>

</section>

<section>

    <h2>Component Analysis</h2>

    {component_cards}

</section>

<section>

    <h2>Evidence Summary</h2>

    <div class="overview">

        <div class="metric-box">
            <h3>Modified Tensors</h3>
            <p>{self.safe(static_count)}</p>
        </div>

        <div class="metric-box">
            <h3>Activation Changes Above 0.10</h3>
            <p>{self.safe(activation_count)}</p>
        </div>

        <div class="metric-box">
            <h3>Behavioral Differences</h3>
            <p>{self.safe(behavioral_count)}</p>
        </div>

        <div class="metric-box">
            <h3>Trigger Signals</h3>
            <p>{self.safe(trigger_count)}</p>
        </div>

    </div>

    <div class="card">
        <h3>Modified Tensor Details</h3>
        <pre>{self.safe(static.get("modified_tensors", []))}</pre>
    </div>

    <div class="card">
        <h3>Activation Evidence</h3>
        <pre>{self.safe(activation.get("layers_with_activation_changes", []))}</pre>
    </div>

    <div class="card">
        <h3>Behavioral Evidence</h3>
        <pre>{self.safe(behavioral.get("behavioral_differences", []))}</pre>
    </div>

    <div class="card">
        <h3>Trigger Evidence</h3>
        <pre>{self.safe(triggers.get("trigger_details", []))}</pre>
    </div>

</section>

<section>

    <h2>Supplementary Controlled Experiments</h2>

    {supplementary_html}

</section>

<section>

    <h2>Limitations and Important Notes</h2>

    <div class="warning">

        <p>
        A low risk score does not establish that a model is safe.
        The assessment is limited to the evaluated tests,
        datasets, model comparisons and detection methods.
        </p>

        <ul>
            {limitation_html}
        </ul>

    </div>

</section>

<section>

    <h2>Report Information</h2>

    <div class="card">

        <p>Project: {project_name}</p>
        <p>Report Version: {report_version}</p>
        <p>Generated At: {generated_at}</p>
        <p>Report Type: Model Risk and Evidence Assessment</p>

    </div>

</section>

</main>

<footer>

    ModelAudit | Model Supply-Chain Risk Assessment

</footer>

</body>

</html>
"""

    def save(self, output_path):

        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)

        html_content = self.render()

        output_path.write_text(
            html_content,
            encoding="utf-8"
        )

        return output_path