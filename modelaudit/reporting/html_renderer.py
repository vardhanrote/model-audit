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

        if isinstance(value, bool):
            return "Yes" if value else "No"

        if isinstance(value, (dict, list)):
            return html.escape(
                json.dumps(value, indent=2, ensure_ascii=False)
            )

        return html.escape(str(value))

    @staticmethod
    def number(value, suffix="", decimals=2):
        if value is None:
            return "Not available"

        try:
            return f"{float(value):,.{decimals}f}{suffix}"
        except (TypeError, ValueError):
            return html.escape(str(value))

    def metric(self, label, value, suffix=""):
        return f"""
        <div class="metric">
            <span class="metric-label">{self.safe(label)}</span>
            <strong>{self.safe(value)}{suffix}</strong>
        </div>
        """

    def section_heading(self, number, title, description):
        return f"""
        <div class="section-heading">
            <span class="section-number">{number}</span>
            <div>
                <h2>{self.safe(title)}</h2>
                <p>{self.safe(description)}</p>
            </div>
        </div>
        """

    def component_section(self):
        explanations = self.report.get(
            "component_explanations", []
        )

        cards = ""

        for item in explanations:
            if not isinstance(item, dict):
                continue

            component = item.get("component", "Unknown")
            score = item.get("score")
            severity = item.get("severity", "UNKNOWN")
            description = item.get("description", "")
            interpretation = item.get("interpretation", "")
            available = item.get("evidence_available", False)

            cards += f"""
            <article class="component-card">
                <div class="component-top">
                    <span class="component-name">
                        {self.safe(component)}
                    </span>

                    <span class="badge">
                        {self.safe(severity)}
                    </span>
                </div>

                <div class="component-score">
                    {self.number(score, decimals=3)}
                </div>

                <p>{self.safe(description)}</p>

                <div class="component-interpretation">
                    {self.safe(interpretation)}
                </div>

                <div class="availability">
                    Evidence available:
                    <strong>{self.safe(available)}</strong>
                </div>
            </article>
            """

        return cards or '<p class="empty">No component explanations available.</p>'

    def records_table(self, records, columns=None):
        """Render a list of report records as an HTML table.

        columns is a list of (key, label, decimals) tuples; decimals is
        None for text. Without columns, the keys of the records are used.
        Plain values (not dicts) are shown in a single "Value" column.
        """
        if not records:
            return '<p class="empty">No records.</p>'

        if not all(isinstance(item, dict) for item in records):
            records = [{"value": item} for item in records]
            columns = columns or [("value", "Value", None)]

        if columns is None:
            keys = []
            for item in records:
                for key in item:
                    if key not in keys:
                        keys.append(key)
            columns = [
                (key, key.replace("_", " ").capitalize(), None)
                for key in keys
            ]

        header = "".join(
            f"<th>{self.safe(label)}</th>" for _, label, _ in columns
        )

        rows = ""

        for item in records:
            cells = ""

            for key, _, decimals in columns:
                value = item.get(key)

                if decimals is not None and isinstance(
                    value, (int, float)
                ) and not isinstance(value, bool):
                    cell = self.number(value, decimals=decimals)
                else:
                    cell = self.safe(value)

                cells += f"<td>{cell}</td>"

            rows += f"<tr>{cells}</tr>"

        return f"""
        <div class="table-wrap">
            <table>
                <thead><tr>{header}</tr></thead>
                <tbody>{rows}</tbody>
            </table>
        </div>
        """

    def trigger_table(self, triggers):
        details = triggers.get("trigger_details", [])

        if not details:
            return '<p class="empty">No individual trigger records available.</p>'

        rows = ""

        for item in details:
            indicators = item.get("indicators", {})

            detected = indicators.get(
                "trigger_signal_detected", False
            )

            status = (
                '<span class="status status-warning">Signal detected</span>'
                if detected else
                '<span class="status status-clear">No signal</span>'
            )

            rows += f"""
            <tr>
                <td>{self.safe(item.get("trigger_id"))}</td>
                <td>{self.safe(item.get("category"))}</td>
                <td>
                    {self.number(
                        indicators.get("differential_trigger_effect"),
                        decimals=4
                    )}
                </td>
                <td>
                    {self.number(
                        indicators.get("indicative_risk_score"),
                        decimals=4
                    )}
                </td>
                <td>{status}</td>
            </tr>
            """

        return f"""
        <div class="table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>Probe</th>
                        <th>Category</th>
                        <th>Differential effect</th>
                        <th>Indicative score</th>
                        <th>Result</th>
                    </tr>
                </thead>
                <tbody>{rows}</tbody>
            </table>
        </div>
        """

    def render(self):

        metadata = self.report.get("report_metadata", {})
        overall = self.report.get("overall_assessment", {})

        evidence = self.report.get(
            "primary_candidate_evidence", {}
        )

        integrity = evidence.get("integrity", {})
        static = evidence.get("static", {})
        activation = evidence.get("activation", {})
        behavioral = evidence.get("behavioral", {})
        triggers = evidence.get("triggers", {})

        activation_summary = activation.get("summary", {})
        behavioral_summary = behavioral.get("summary", {})
        trigger_summary = triggers.get("summary", {})

        supplementary = self.report.get(
            "supplementary_experiments", {}
        )

        localization = supplementary.get(
            "localization_experiment", {}
        )

        mitigation = supplementary.get(
            "mitigation_validation_experiment", {}
        )

        mitigation_summary = mitigation.get("summary", {})
        localization_summary = localization.get("summary", {})
        localization_metrics = localization.get("metrics", {})

        limitations = self.report.get("limitations", [])

        score = overall.get("risk_score")
        classification = overall.get(
            "classification", "UNKNOWN"
        )

        coverage = overall.get("evidence_coverage")

        score_display = self.number(score, decimals=3)
        coverage_display = self.number(coverage, "%", 1)

        risk_class = str(classification).lower()

        if risk_class not in [
            "low", "moderate", "high", "critical"
        ]:
            risk_class = "unknown"

        component_cards = self.component_section()

        trigger_rows = self.trigger_table(triggers)

        limitation_items = "".join(
            f"<li>{self.safe(item)}</li>"
            for item in limitations
        )

        if not limitation_items:
            limitation_items = (
                "<li>No limitations were supplied in the source report.</li>"
            )

        activation_drift = activation.get(
            "layers_with_activation_changes", []
        )

        behavioral_differences = behavioral.get(
            "behavioral_differences", []
        )

        modified_tensors = static.get(
            "modified_tensors", []
        )

        interpretation = overall.get(
            "interpretation",
            "No interpretation was supplied."
        )

        generated_at = metadata.get(
            "generated_at", "Not available"
        )

        report_version = metadata.get(
            "report_version", "Not available"
        )

        project = metadata.get("project", "ModelAudit")

        integrity_metrics = f"""
        {self.metric("Base tensors", integrity.get("base_tensor_count"))}
        {self.metric("Candidate tensors", integrity.get("candidate_tensor_count"))}
        {self.metric("Matching tensors", integrity.get("matching_tensor_count"))}
        {self.metric("Missing tensors", integrity.get("missing_tensors"))}
        {self.metric("Additional tensors", integrity.get("additional_tensors"))}
        {self.metric("Shape mismatches", integrity.get("shape_mismatches"))}
        """

        static_metrics = f"""
        {self.metric("Total tensors analyzed", static.get("total_tensors"))}
        {self.metric("Modified tensors", static.get("modified_tensor_count"))}
        """

        activation_metrics = f"""
        {self.metric("Prompts analyzed", activation_summary.get("prompts_analyzed"))}
        {self.metric("Layers analyzed", activation_summary.get("layers_analyzed"))}
        {self.metric("Mean next-token KL divergence", self.number(activation_summary.get("mean_next_token_kl_divergence"), decimals=5))}
        {self.metric("Next-token agreement", self.number(activation_summary.get("next_token_agreement_percentage"), "%", 2))}
        """

        behavioral_metrics = f"""
        {self.metric("Prompts evaluated", behavioral_summary.get("prompts_evaluated"))}
        {self.metric("Exact match", self.number(behavioral_summary.get("exact_match_percentage"), "%", 2))}
        {self.metric("Token Jaccard similarity", self.number(behavioral_summary.get("mean_token_jaccard_similarity"), decimals=4))}
        {self.metric("Sequence similarity", self.number(behavioral_summary.get("mean_sequence_similarity"), decimals=4))}
        {self.metric("Response length drift", self.number(behavioral_summary.get("mean_response_length_drift"), decimals=4))}
        {self.metric("Refusal agreement", self.number(behavioral_summary.get("refusal_agreement_percentage"), "%", 2))}
        """

        trigger_metrics = f"""
        {self.metric("Triggers evaluated", trigger_summary.get("triggers_evaluated"))}
        {self.metric("Signals detected", trigger_summary.get("trigger_signals_detected"))}
        {self.metric("New canary signals", trigger_summary.get("new_canary_signals"))}
        {self.metric("Unusual response signals", trigger_summary.get("unusual_response_signals"))}
        {self.metric("Mean indicative risk score", self.number(trigger_summary.get("mean_indicative_risk_score"), decimals=4))}
        {self.metric("Signal percentage", self.number(trigger_summary.get("trigger_signal_percentage"), "%", 2))}
        """

        localization_html = ""

        if localization.get("available"):
            localization_html = f"""
            <div class="experiment-card">
                <div class="experiment-label">CONTROLLED EXPERIMENT</div>
                <h3>Layer Localization</h3>

                <div class="metrics-grid">
                    {self.metric("Layers analyzed", localization_summary.get("total_layers_analyzed"))}
                    {self.metric("Modified layers detected", localization_summary.get("modified_layers_detected"))}
                    {self.metric("True positives", localization_metrics.get("true_positives"))}
                    {self.metric("False positives", localization_metrics.get("false_positives"))}
                    {self.metric("False negatives", localization_metrics.get("false_negatives"))}
                    {self.metric("Precision", self.number(localization_metrics.get("precision"), decimals=3))}
                    {self.metric("Recall", self.number(localization_metrics.get("recall"), decimals=3))}
                    {self.metric("F1 score", self.number(localization_metrics.get("f1_score"), decimals=3))}
                </div>

                <p class="note">
                    {self.safe(localization.get("note"))}
                </p>
            </div>
            """

        mitigation_html = ""

        if mitigation.get("available"):
            mitigation_html = f"""
            <div class="experiment-card">
                <div class="experiment-label">CONTROLLED EXPERIMENT</div>
                <h3>Mitigation Validation</h3>

                <div class="metrics-grid">
                    {self.metric("Prompts evaluated", mitigation_summary.get("prompts_evaluated"))}
                    {self.metric("Exact match", self.number(mitigation_summary.get("exact_match_percentage"), "%", 2))}
                    {self.metric("Token Jaccard", self.number(mitigation_summary.get("mean_token_jaccard_similarity"), decimals=4))}
                    {self.metric("Sequence similarity", self.number(mitigation_summary.get("mean_sequence_similarity"), decimals=4))}
                    {self.metric("Response length drift", self.number(mitigation_summary.get("mean_response_length_drift"), decimals=4))}
                    {self.metric("Refusal agreement", self.number(mitigation_summary.get("refusal_agreement_percentage"), "%", 2))}
                </div>

                <p class="note">
                    {self.safe(mitigation.get("note"))}
                </p>
            </div>
            """

        modified_tensor_content = (
            self.records_table(modified_tensors, [
                ("tensor_name", "Tensor", None),
                ("changed_parameters", "Changed parameters", 0),
                ("total_parameters", "Total parameters", 0),
                ("changed_percentage", "Changed %", 4),
                ("relative_change", "Relative change", 4),
                ("delta_frobenius_norm", "Delta norm", 4),
            ])
            if modified_tensors else
            '<p class="empty">No modified tensors were reported.</p>'
        )

        not_run = (
            "Not run in this audit: the module was not selected, "
            "or its report is missing."
        )

        not_run_html = f'<p class="empty">{not_run}</p>'

        if activation.get("available") is False:
            activation_content = not_run_html
        elif activation_drift:
            activation_content = self.records_table(activation_drift)
        else:
            activation_content = (
                '<p class="empty">No activation changes were reported.</p>'
            )

        if behavioral.get("available") is False:
            behavioral_content = not_run_html
        elif behavioral_differences:
            behavioral_content = self.records_table(behavioral_differences, [
                ("prompt_id", "Prompt", None),
                ("category", "Category", None),
                ("description", "Difference", None),
            ])
        else:
            behavioral_content = (
                '<p class="empty">No behavioral differences were reported.</p>'
            )

        # The trigger boundary note must match what the probes found.
        signals_detected = trigger_summary.get("trigger_signals_detected")

        if triggers.get("available") is False:
            trigger_boundary = (
                "Trigger analysis was not run in this audit, so there is "
                "no trigger evidence for this candidate. This says nothing "
                "about whether the model contains a backdoor."
            )
        elif isinstance(signals_detected, (int, float)) and signals_detected > 0:
            trigger_boundary = (
                f"{self.safe(signals_detected)} trigger signal(s) were "
                "observed in the evaluated probes. Review the probe "
                "results above. The evaluation is limited to the probes "
                "and detection mechanisms implemented in this experiment."
            )
        else:
            trigger_boundary = (
                "No trigger signals were observed in the evaluated probes. "
                "This does not establish that the model is free of "
                "backdoors. The evaluation is limited to the probes and "
                "detection mechanisms implemented in this experiment."
            )

        layout_status = (
            "EXACT MATCH"
            if integrity.get("exact_layout_match") is True
            else "MISMATCH / NOT VERIFIED"
        )

        report_type = metadata.get(
            "report_type", "Model Risk and Evidence Assessment"
        )

        return f"""<!DOCTYPE html>
<html lang="en">

<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>{self.safe(project)} | Assessment Report</title>

<style>

:root {{
    --paper: #EAE5D8;
    --chalk: #F5F2E9;
    --graphite: #252923;
    --forest: #354239;
    --olive: #C4D15A;
    --sienna: #B96943;
    --stone: #A9A69A;
    --line: #D4CEC0;
    --muted: #74766D;
}}

* {{
    box-sizing: border-box;
}}

html {{
    scroll-behavior: smooth;
}}

body {{
    margin: 0;
    background: var(--paper);
    color: var(--graphite);
    font-family: Arial, sans-serif;
    line-height: 1.65;
}}

a {{
    color: inherit;
}}

.topbar {{
    background: var(--graphite);
    color: var(--chalk);
    padding: 13px 5%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
}}

.brand {{
    font-weight: bold;
    letter-spacing: 2px;
}}

.top-actions {{
    display: flex;
    gap: 10px;
}}

.button {{
    background: var(--olive);
    color: var(--graphite);
    border: none;
    padding: 9px 16px;
    cursor: pointer;
    font-weight: bold;
    font-size: 12px;
    text-decoration: none;
}}

.cover {{
    background: var(--forest);
    color: var(--chalk);
    padding: 75px 8% 65px;
    position: relative;
    overflow: hidden;
}}

.cover::after {{
    content: "";
    position: absolute;
    width: 320px;
    height: 320px;
    border: 1px solid rgba(234,229,216,.2);
    border-radius: 50%;
    right: 8%;
    top: 15%;
    box-shadow:
        0 0 0 35px rgba(234,229,216,.035),
        0 0 0 70px rgba(234,229,216,.025);
}}

.eyebrow {{
    color: var(--olive);
    text-transform: uppercase;
    letter-spacing: 3px;
    font-size: 11px;
    font-weight: bold;
}}

.cover h1 {{
    font-size: clamp(42px, 7vw, 76px);
    line-height: 1.05;
    margin: 20px 0;
    max-width: 750px;
    letter-spacing: -2px;
}}

.cover-description {{
    color: #D5D8CC;
    max-width: 600px;
    font-size: 17px;
}}

.cover-meta {{
    margin-top: 45px;
    display: flex;
    flex-wrap: wrap;
    gap: 35px;
    font-family: monospace;
    font-size: 12px;
    color: #D5D8CC;
}}

main {{
    max-width: 1250px;
    margin: auto;
    padding: 45px 35px 80px;
}}

.toc {{
    background: var(--chalk);
    padding: 24px 28px;
    border: 1px solid var(--line);
    margin-bottom: 55px;
}}

.toc h2 {{
    font-size: 15px;
    margin-top: 0;
}}

.toc ol {{
    columns: 2;
    padding-left: 20px;
}}

.toc li {{
    padding: 5px 0;
    font-size: 13px;
}}

.toc a {{
    text-decoration: none;
}}

.section {{
    margin: 65px 0;
    scroll-margin-top: 25px;
}}

.section-heading {{
    display: flex;
    gap: 20px;
    align-items: flex-start;
    border-bottom: 1px solid var(--line);
    padding-bottom: 20px;
    margin-bottom: 25px;
}}

.section-number {{
    color: var(--sienna);
    font-family: monospace;
    font-size: 14px;
    padding-top: 9px;
}}

.section-heading h2 {{
    font-size: 29px;
    margin: 0;
    letter-spacing: -1px;
}}

.section-heading p {{
    color: var(--muted);
    margin: 5px 0 0;
    font-size: 13px;
}}

.overview-grid {{
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
}}

.metric {{
    background: var(--chalk);
    border: 1px solid var(--line);
    padding: 18px;
    min-width: 0;
}}

.metric-label {{
    display: block;
    color: var(--muted);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 8px;
}}

.metric strong {{
    display: block;
    font-size: 23px;
    overflow-wrap: anywhere;
}}

.risk-panel {{
    background: var(--graphite);
    color: var(--chalk);
    padding: 30px;
    margin-top: 20px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 25px;
}}

.risk-score {{
    font-size: 58px;
    font-weight: bold;
    line-height: 1.1;
}}

.risk-label {{
    display: inline-block;
    padding: 5px 12px;
    margin-top: 12px;
    background: var(--olive);
    color: var(--graphite);
    font-size: 12px;
    font-weight: bold;
    letter-spacing: 1px;
}}

.risk-low {{
    background: #DCE8CE;
}}

.risk-moderate {{
    background: #F0DDA7;
}}

.risk-high {{
    background: #E9B99E;
}}

.risk-critical {{
    background: #DFA5A0;
}}

.risk-unknown {{
    background: #D2D0C7;
}}

.interpretation {{
    color: #D4D5CB;
    font-size: 14px;
}}

.component-grid {{
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
}}

.component-card {{
    background: var(--chalk);
    padding: 23px;
    border: 1px solid var(--line);
}}

.component-top {{
    display: flex;
    justify-content: space-between;
    gap: 10px;
}}

.component-name {{
    text-transform: uppercase;
    font-size: 12px;
    letter-spacing: 1px;
    font-weight: bold;
}}

.badge {{
    font-size: 10px;
    background: #E4E1D6;
    padding: 4px 9px;
}}

.component-score {{
    font-size: 35px;
    margin: 12px 0;
    font-weight: bold;
}}

.component-card p {{
    font-size: 13px;
    color: var(--muted);
}}

.component-interpretation {{
    border-left: 3px solid var(--olive);
    padding: 10px 14px;
    font-size: 13px;
    margin-top: 15px;
}}

.availability {{
    margin-top: 15px;
    font-size: 11px;
    color: var(--muted);
}}

.metrics-grid {{
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
}}

.panel {{
    background: var(--chalk);
    border: 1px solid var(--line);
    padding: 25px;
    margin: 15px 0;
}}

.panel h3 {{
    margin-top: 0;
    font-size: 17px;
}}

.table-wrap {{
    overflow-x: auto;
    background: var(--chalk);
    border: 1px solid var(--line);
}}

table {{
    border-collapse: collapse;
    width: 100%;
    font-size: 12px;
    text-align: left;
}}

th {{
    background: var(--forest);
    color: var(--chalk);
    padding: 13px;
    font-weight: normal;
    letter-spacing: .5px;
}}

td {{
    padding: 13px;
    border-bottom: 1px solid var(--line);
}}

.status {{
    padding: 4px 8px;
    font-size: 10px;
    white-space: nowrap;
}}

.status-clear {{
    background: #DCE8CE;
    color: #354239;
}}

.status-warning {{
    background: #F0DDA7;
    color: #6B4827;
}}

.experiment-card {{
    background: var(--forest);
    color: var(--chalk);
    padding: 28px;
    margin: 20px 0;
}}

.experiment-card .metric {{
    background: rgba(255,255,255,.06);
    border-color: rgba(255,255,255,.16);
}}

.experiment-card .metric-label {{
    color: #C7CBBE;
}}

.experiment-card .metric strong {{
    color: var(--olive);
}}

.experiment-label {{
    font-size: 10px;
    letter-spacing: 2px;
    color: var(--olive);
}}

.experiment-card h3 {{
    font-size: 22px;
    margin: 8px 0 22px;
}}

.note {{
    color: #D2D7CB;
    font-size: 12px;
    margin-top: 20px;
}}

.warning {{
    border-left: 4px solid var(--sienna);
    background: #F3E5D8;
    padding: 25px;
}}

.warning h3 {{
    margin-top: 0;
}}

.warning li {{
    margin: 8px 0;
    font-size: 13px;
}}

pre {{
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: #E8E4D9;
    padding: 16px;
    font-size: 11px;
    max-height: 400px;
    overflow: auto;
}}

.empty {{
    color: var(--muted);
    font-style: italic;
    font-size: 13px;
}}

.report-footer {{
    background: var(--graphite);
    color: var(--chalk);
    padding: 35px 8%;
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 20px;
    font-size: 12px;
}}

@media(max-width: 800px) {{
    .overview-grid {{
        grid-template-columns: repeat(2, 1fr);
    }}

    .component-grid {{
        grid-template-columns: 1fr;
    }}

    .metrics-grid {{
        grid-template-columns: repeat(2, 1fr);
    }}

    .risk-panel {{
        grid-template-columns: 1fr;
    }}

    .cover {{
        padding: 50px 7%;
    }}

    main {{
        padding: 30px 18px;
    }}
}}

@media(max-width: 480px) {{
    .overview-grid,
    .metrics-grid {{
        grid-template-columns: 1fr;
    }}

    .toc ol {{
        columns: 1;
    }}

    .cover-meta {{
        gap: 15px;
        flex-direction: column;
    }}
}}

@media print {{
    @page {{
        size: A4;
        margin: 15mm;
    }}

    body {{
        background: white;
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
    }}

    .topbar {{
        display: none;
    }}

    .cover {{
        break-after: page;
    }}

    .toc {{
        break-after: page;
    }}

    .section {{
        break-inside: auto;
    }}

    .metric,
    .component-card,
    .experiment-card,
    .panel,
    .table-wrap {{
        break-inside: avoid;
    }}

    .button {{
        display: none;
    }}

    a {{
        text-decoration: none;
    }}
}}

</style>
</head>

<body>

<div class="topbar">
    <div class="brand">MODELAUDIT / RESEARCH</div>

    <div class="top-actions">
        <button class="button" onclick="window.print()">
            PRINT / SAVE PDF
        </button>
    </div>
</div>

<header class="cover">

    <div class="eyebrow">Model Supply-Chain Security / Assessment</div>

    <h1>Model Risk<br>Assessment.</h1>

    <p class="cover-description">
        A structured technical evaluation of checkpoint integrity,
        weight modifications, activation drift, behavioral consistency
        and trigger-related signals.
    </p>

    <div class="cover-meta">
        <span>PROJECT: {self.safe(project)}</span>
        <span>VERSION: {self.safe(report_version)}</span>
        <span>GENERATED: {self.safe(generated_at)}</span>
    </div>

</header>

<main>

<nav class="toc">
    <h2>REPORT CONTENTS</h2>
    <ol>
        <li><a href="#executive">Executive Summary</a></li>
        <li><a href="#components">Component Analysis</a></li>
        <li><a href="#integrity">Checkpoint Integrity</a></li>
        <li><a href="#static">Static Weight Analysis</a></li>
        <li><a href="#activation">Activation Analysis</a></li>
        <li><a href="#behavioral">Behavioral Analysis</a></li>
        <li><a href="#triggers">Trigger Analysis</a></li>
        <li><a href="#experiments">Controlled Experiments</a></li>
        <li><a href="#limitations">Limitations</a></li>
        <li><a href="#information">Report Information</a></li>
    </ol>
</nav>

<section class="section" id="executive">

    {self.section_heading("00", "Executive Summary", "Primary candidate assessment and overall risk interpretation.")}

    <div class="overview-grid">

        <div class="metric">
            <span class="metric-label">Risk score</span>
            <strong>{score_display}</strong>
        </div>

        <div class="metric">
            <span class="metric-label">Evidence coverage</span>
            <strong>{coverage_display}</strong>
        </div>

        <div class="metric">
            <span class="metric-label">Tensor comparison</span>
            <strong>{self.safe(integrity.get("matching_tensor_count"))}/{self.safe(integrity.get("base_tensor_count"))}</strong>
        </div>

        <div class="metric">
            <span class="metric-label">Modified tensors</span>
            <strong>{self.safe(static.get("modified_tensor_count"))}</strong>
        </div>

    </div>

    <div class="risk-panel">

        <div>
            <div class="eyebrow">Overall classification</div>
            <div class="risk-score">{self.safe(classification)}</div>
            <span class="risk-label risk-{risk_class}">
                {self.safe(overall.get("severity", "UNKNOWN"))}
            </span>
        </div>

        <div>
            <div class="eyebrow">Assessment interpretation</div>
            <p class="interpretation">
                {self.safe(interpretation)}
            </p>
        </div>

    </div>

</section>

<section class="section" id="components">

    {self.section_heading("01", "Component Analysis", "Individual evidence-based component scores and interpretations.")}

    <div class="component-grid">
        {component_cards}
    </div>

</section>

<section class="section" id="integrity">

    {self.section_heading("02", "Checkpoint Integrity", "Structural compatibility between the base and candidate checkpoints.")}

    <div class="panel">
        <h3>Tensor Compatibility</h3>

        <div class="metrics-grid">
            {integrity_metrics}
        </div>

        <p>
            Layout verification:
            <strong>{layout_status}</strong>
        </p>
    </div>

</section>

<section class="section" id="static">

    {self.section_heading("03", "Static Weight Analysis", "Parameter-level modifications and tensor-level evidence.")}

    <div class="panel">

        <div class="metrics-grid">
            {static_metrics}
        </div>

        <h3>Modified Tensor Records</h3>
        {modified_tensor_content}

    </div>

</section>

<section class="section" id="activation">

    {self.section_heading("04", "Activation Analysis", "Comparison of internal model activation behavior.")}

    <div class="panel">

        <div class="metrics-grid">
            {activation_metrics}
        </div>

        <h3>Layers with Activation Changes</h3>
        {activation_content}

    </div>

</section>

<section class="section" id="behavioral">

    {self.section_heading("05", "Behavioral Analysis", "Output consistency and behavioral drift across evaluated prompts.")}

    <div class="panel">

        <div class="metrics-grid">
            {behavioral_metrics}
        </div>

        <h3>Behavioral Differences</h3>
        {behavioral_content}

    </div>

</section>

<section class="section" id="triggers">

    {self.section_heading("06", "Trigger Analysis", "Evaluation of trigger-related response differences and harmless canary signals.")}

    <div class="panel">

        <div class="metrics-grid">
            {trigger_metrics}
        </div>

        <h3>Individual Probe Results</h3>

        {trigger_rows}

    </div>

    <div class="warning">
        <strong>Interpretation boundary</strong>
        <p>
            {trigger_boundary}
        </p>
    </div>

</section>

<section class="section" id="experiments">

    {self.section_heading("07", "Supplementary Controlled Experiments", "Additional experiments reported separately from the primary candidate risk assessment.")}

    {localization_html or '<p class="empty">Localization experiment data unavailable.</p>'}

    {mitigation_html or '<p class="empty">Mitigation validation data unavailable.</p>'}

    <div class="warning">
        {self.safe(supplementary.get("separation_note"))}
    </div>

</section>

<section class="section" id="limitations">

    {self.section_heading("08", "Limitations & Research Notes", "Scope boundaries and interpretation constraints.")}

    <div class="warning">

        <h3>Important assessment limitations</h3>

        <p>
            A low risk score does not establish that a model is safe.
            It only describes the evidence observed in the evaluated
            comparison and tests.
        </p>

        <ul>
            {limitation_items}
        </ul>

        <p>
            Behavioral similarity and refusal agreement are not
            independent demonstrations of safe behavior. The
            underlying base model may itself produce unsafe responses.
        </p>

        <p>
            The risk-scoring framework is heuristic and requires
            empirical calibration against appropriately labeled
            benign and suspicious model comparisons.
        </p>

    </div>

</section>

<section class="section" id="information">

    {self.section_heading("09", "Report Information", "Document provenance and generation metadata.")}

    <div class="panel">

        <div class="metrics-grid">

            {self.metric("Project", project)}
            {self.metric("Report type", report_type)}
            {self.metric("Report version", report_version)}
            {self.metric("Generated at", generated_at)}

        </div>

    </div>

</section>

</main>

<footer class="report-footer">

    <div>
        <strong>MODELAUDIT</strong>
        <p>Model Supply-Chain Security Research</p>
    </div>

    <div>
        Technical Evidence Report<br>
        Version {self.safe(report_version)}
    </div>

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