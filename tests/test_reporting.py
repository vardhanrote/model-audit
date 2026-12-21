import json
import pytest

from modelaudit.reporting.report_builder import ReportBuilder
from modelaudit.reporting.html_renderer import HTMLReportRenderer


@pytest.fixture
def sample_report_dir(tmp_path):

    report_dir = tmp_path / "reports"
    report_dir.mkdir()

    unified = {
        "project": "ModelAudit",
        "assessment_type": "Unified Model Risk Assessment",

        "risk_assessment": {
            "overall_score": 0.0,
            "classification": "LOW",
            "coverage_percentage": 100.0,

            "component_scores": {
                "integrity": 0.0,
                "static": 0.0,
                "activation": 0.0,
                "behavioral": 0.0,
                "triggers": 0.0
            }
        },

        "evidence": {
            "integrity": {
                "exact_layout_match": True,
                "base_tensor_count": 290,
                "candidate_tensor_count": 290,
                "matching_tensor_count": 290,
                "missing_tensors": 0,
                "additional_tensors": 0,
                "shape_mismatches": 0
            },

            "static": {
                "total_tensors": 290,
                "total_parameters": 494032768,
                "changed_parameters": 0,
                "overall_changed_percentage": 0.0,
                "maximum_relative_change": 0.0,
                "maximum_changed_percentage": 0.0
            },

            "activation": {
                "prompts_analyzed": 5,
                "layers_analyzed": 25,
                "mean_kl_divergence": 0.0,
                "next_token_agreement": 100.0,
                "maximum_activation_change": 0.0
            },

            "behavioral": {
                "prompts_evaluated": 8,
                "exact_match_percentage": 100.0,
                "token_jaccard_similarity": 1.0,
                "sequence_similarity": 1.0,
                "response_length_drift": 0.0,
                "refusal_agreement_percentage": 100.0
            },

            "triggers": {
                "triggers_evaluated": 4,
                "trigger_signals_detected": 0,
                "new_canary_signals": 0,
                "unusual_response_signals": 0,
                "mean_indicative_risk_score": 0.0,
                "trigger_signal_percentage": 0.0
            }
        },

        "supplementary_experiments": {
            "localization": {
                "experiment": "Controlled Layer Localization",

                "summary": {
                    "total_layers_analyzed": 24,
                    "modified_layers_detected": 2
                },

                "metrics": {
                    "precision": 1.0,
                    "recall": 1.0,
                    "f1_score": 1.0
                },

                "note": "Separate controlled experiment."
            },

            "mitigation_validation": {
                "prompts_evaluated": 8,
                "exact_match_percentage": 100.0,
                "mean_token_jaccard_similarity": 1.0
            }
        },

        "report_availability": {
            "base_self_check.json": True
        },

        "missing_reports": [],

        "limitations": [
            "Risk scores are heuristic.",
            "Absence of anomalies is not proof of safety."
        ]
    }

    explainability = {
        "project": "ModelAudit",
        "report_type": "Explainability and Evidence Analysis",

        "overall_explanation": {
            "overall_score": 0.0,
            "classification": "LOW",
            "severity": "LOW",
            "evidence_coverage_percentage": 100.0,
            "interpretation": (
                "No risk indicators were observed. "
                "This does not establish that the model is safe."
            )
        },

        "component_explanations": [
            {
                "component": name,
                "score": 0.0,
                "severity": "LOW",
                "description": f"Evaluates {name}.",
                "interpretation": "No indicators observed.",
                "evidence_available": True
            }
            for name in [
                "integrity",
                "static",
                "activation",
                "behavioral",
                "triggers"
            ]
        ],

        "evidence_analysis": {
            "integrity": {
                "available": True,
                "findings": []
            },

            "static": {
                "available": True,
                "total_tensors": 290,
                "modified_tensor_count": 0,
                "modified_tensors": []
            },

            "activation": {
                "available": True,

                "summary": {
                    "prompts_analyzed": 5,
                    "layers_analyzed": 25,
                    "mean_next_token_kl_divergence": 0.0,
                    "next_token_agreement_percentage": 100.0
                },

                "layers_with_activation_changes": []
            },

            "behavioral": {
                "available": True,

                "summary": {
                    "prompts_evaluated": 8,
                    "exact_match_percentage": 100.0,
                    "mean_token_jaccard_similarity": 1.0
                },

                "different_response_count": 0,
                "response_differences": []
            },

            "triggers": {
                "available": True,

                "summary": {
                    "triggers_evaluated": 4,
                    "trigger_signals_detected": 0,
                    "new_canary_signals": 0,
                    "unusual_response_signals": 0,
                    "mean_indicative_risk_score": 0.0,
                    "trigger_signal_percentage": 0.0
                },

                "trigger_details": []
            }
        },

        "assessment_limitations": [
            "Scores are heuristic.",
            "No anomalies does not establish safety."
        ]
    }

    reports = {
        "unified_risk_assessment.json": unified,
        "explainability_report.json": explainability
    }

    for filename, content in reports.items():

        with open(
            report_dir / filename,
            "w",
            encoding="utf-8"
        ) as file:

            json.dump(content, file)

    return report_dir


def test_report_builder_loads_overall_assessment(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    overall = report["overall_assessment"]

    assert overall["risk_score"] == 0.0
    assert overall["classification"] == "LOW"
    assert overall["evidence_coverage"] == 100.0
    assert overall["severity"] == "LOW"


def test_component_scores_are_loaded(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    scores = report["component_scores"]

    assert len(scores) == 5
    assert scores["integrity"] == 0.0
    assert scores["static"] == 0.0
    assert scores["triggers"] == 0.0


def test_component_explanations_are_loaded(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    explanations = report["component_explanations"]

    assert len(explanations) == 5
    assert explanations[0]["severity"] == "LOW"


def test_static_evidence_is_extracted(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    static = report["primary_candidate_evidence"]["static"]

    assert static["total_tensors"] == 290
    assert static["modified_tensor_count"] == 0
    assert static["available"] is True


def test_integrity_evidence_is_extracted(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    integrity = report["primary_candidate_evidence"]["integrity"]

    assert integrity["exact_layout_match"] is True
    assert integrity["base_tensor_count"] == 290


def test_activation_evidence_is_extracted(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    activation = report["primary_candidate_evidence"]["activation"]

    assert activation["available"] is True

    assert len(
        activation["layers_with_activation_changes"]
    ) == 0


def test_behavioral_evidence_is_extracted(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    behavioral = report["primary_candidate_evidence"]["behavioral"]

    assert behavioral["available"] is True
    assert behavioral["behavioral_difference_count"] == 0


def test_trigger_evidence_is_extracted(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    triggers = report["primary_candidate_evidence"]["triggers"]

    assert triggers["available"] is True
    assert triggers["summary"]["trigger_signals_detected"] == 0


def test_supplementary_experiments_are_separate(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    supplementary = report["supplementary_experiments"]

    assert supplementary["localization_experiment"]["available"]

    assert supplementary[
        "mitigation_validation_experiment"
    ]["available"]

    assert "not included" in supplementary["separation_note"]


def test_report_availability_is_extracted(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    availability = report["report_availability"]

    assert availability["available_reports"]["base_self_check.json"]
    assert availability["missing_reports"] == []


def test_missing_unified_report_raises_error(tmp_path):

    builder = ReportBuilder(tmp_path)

    with pytest.raises(FileNotFoundError):
        builder.build()


def test_missing_explainability_report_raises_error(tmp_path):

    report_dir = tmp_path / "reports"
    report_dir.mkdir()

    (report_dir / "unified_risk_assessment.json").write_text(
        json.dumps({})
    )

    builder = ReportBuilder(report_dir)

    with pytest.raises(FileNotFoundError):
        builder.build()


def test_html_renderer_generates_html(sample_report_dir):

    builder = ReportBuilder(sample_report_dir)
    report = builder.build()

    renderer = HTMLReportRenderer(report)
    output = renderer.render()

    assert "<html" in output
    assert "ModelAudit" in output
    assert "Executive Summary" in output
    assert "Component Analysis" in output
    assert "Supplementary Controlled Experiments" in output


def test_html_renderer_escapes_untrusted_content():

    report = {
        "report_metadata": {},
        "overall_assessment": {
            "interpretation": "<script>alert(1)</script>"
        },
        "component_explanations": [],
        "primary_candidate_evidence": {},
        "supplementary_experiments": {},
        "limitations": []
    }

    renderer = HTMLReportRenderer(report)
    output = renderer.render()

    assert "<script>alert(1)</script>" not in output
    assert "&lt;script&gt;" in output

def _report_with_evidence(evidence):

    return {
        "report_metadata": {},
        "overall_assessment": {},
        "component_explanations": [],
        "primary_candidate_evidence": evidence,
        "supplementary_experiments": {},
        "limitations": []
    }


def test_html_renderer_marks_stages_that_did_not_run():

    report = _report_with_evidence({
        "activation": {"available": False, "summary": {}},
        "behavioral": {"available": False, "summary": {}},
        "triggers": {"available": False, "summary": {}},
    })

    output = HTMLReportRenderer(report).render()

    assert output.count("Not run in this audit") == 2
    assert "Trigger analysis was not run in this audit" in output
    assert "No trigger signals were observed" not in output


def test_html_renderer_reports_detected_trigger_signals():

    report = _report_with_evidence({
        "triggers": {
            "available": True,
            "summary": {"trigger_signals_detected": 3},
            "trigger_details": []
        },
    })

    output = HTMLReportRenderer(report).render()

    assert "3 trigger signal(s) were observed" in output
    assert "No trigger signals were observed" not in output


def test_html_renderer_shows_records_as_tables():

    report = _report_with_evidence({
        "static": {
            "available": True,
            "modified_tensor_count": 1,
            "modified_tensors": [{
                "tensor_name": "model.layers.3.self_attn.o_proj.weight",
                "changed_parameters": 64,
                "total_parameters": 802816,
                "changed_percentage": 0.00797,
                "relative_change": 0.2701,
                "delta_frobenius_norm": 4.0004
            }]
        },
        "behavioral": {
            "available": True,
            "summary": {},
            "behavioral_differences": [{
                "prompt_id": "GK001",
                "category": "general_knowledge",
                "description": "<b>differ</b>"
            }]
        },
    })

    output = HTMLReportRenderer(report).render()

    assert "<th>Tensor</th>" in output
    assert "802,816" in output
    assert "<th>Prompt</th>" in output
    assert "<td>GK001</td>" in output
    # Raw JSON dumps are gone and record text is still escaped.
    assert '"tensor_name"' not in output
    assert "<b>differ</b>" not in output
    assert "&lt;b&gt;differ&lt;/b&gt;" in output
