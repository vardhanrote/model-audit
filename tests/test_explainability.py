import json

import pytest

from modelaudit.explainability.evidence_analyzer import (
    EvidenceAnalyzer
)
from modelaudit.explainability.explanations import (
    ExplanationGenerator
)
from modelaudit.risk.classification import RiskClassifier


@pytest.fixture
def generator():
    return ExplanationGenerator()


def test_zero_score_severity(generator):

    assert generator.determine_severity(0) == "LOW"


def test_low_severity(generator):

    assert generator.determine_severity(15) == "LOW"


def test_medium_severity(generator):

    assert generator.determine_severity(35) == "MODERATE"


def test_high_severity(generator):

    assert generator.determine_severity(60) == "HIGH"


def test_critical_severity(generator):

    assert generator.determine_severity(90) == "CRITICAL"


def test_missing_score(generator):

    assert generator.determine_severity(None) == "UNKNOWN"


def test_zero_risk_explanation(generator):

    result = generator.explain_component(
        "static",
        0,
        {}
    )

    assert result["severity"] == "LOW"

    assert "No risk indicators" in result["interpretation"]


def test_small_low_score_is_not_a_risk_indicator(generator):

    # A near-zero score (e.g. a tiny KL divergence) is a measured
    # difference in the LOW band, not "risk indicators observed".
    result = generator.explain_component(
        "activation",
        0.2,
        {"available": True}
    )

    assert result["severity"] == "LOW"
    assert "Minor differences" in result["interpretation"]
    assert "Risk indicators were observed" not in result["interpretation"]


def test_moderate_score_reports_risk_indicators(generator):

    result = generator.explain_component(
        "static",
        27.01,
        {"available": True}
    )

    assert result["severity"] == "MODERATE"
    assert "Risk indicators were observed" in result["interpretation"]


def test_missing_evidence_explanation(generator):

    result = generator.explain_component(
        "static",
        None,
        None
    )

    assert result["severity"] == "UNKNOWN"

    assert result["evidence_available"] is False


def test_unavailable_evidence_explanation(generator):

    # The evidence analyzer reports a skipped or missing stage as a
    # dict with available=False, not as None.
    result = generator.explain_component(
        "activation",
        None,
        {"available": False, "summary": {}}
    )

    assert result["severity"] == "UNKNOWN"
    assert result["evidence_available"] is False
    assert "did not run" in result["interpretation"]


def test_overall_explanation(generator):

    result = generator.generate_overall_explanation(
        0,
        "LOW",
        100
    )

    assert result["overall_score"] == 0

    assert result["classification"] == "LOW"

    assert "does not establish" in result["interpretation"]


def test_component_explanations(generator):

    scores = {
        "integrity": 0,
        "static": 0,
        "activation": 0,
        "behavioral": 0,
        "triggers": 0
    }

    evidence = {
        key: {}
        for key in scores
    }

    results = generator.generate_component_explanations(
        scores,
        evidence
    )

    assert len(results) == 5


def test_invalid_score_bounds(generator):

    assert generator.determine_severity(-10) == "LOW"

    assert generator.determine_severity(120) == "CRITICAL"

@pytest.mark.parametrize(
    "score",
    [0, 10, 19.9, 20, 25, 39.9, 40, 50, 69.9, 70, 75, 100]
)
def test_severity_matches_risk_classification(generator, score):

    # One score must get one label everywhere in the report.
    assert generator.determine_severity(score) == (
        RiskClassifier.classify(score)
    )


def _behavioral_prompt(prompt_id, exact_match):

    # Same shape as compare_behavior() writes to behavioral_analysis.json.
    return {
        "id": prompt_id,
        "category": "general_knowledge",
        "prompt": "p",
        "base_response": "a",
        "candidate_response": "a" if exact_match else "b",
        "metrics": {
            "exact_match": exact_match,
            "token_jaccard_similarity": 1.0 if exact_match else 0.5
        }
    }


def test_behavioral_differences_are_counted(tmp_path):

    report = {
        "summary": {"prompts_evaluated": 3},
        "prompt_analysis": [
            _behavioral_prompt("GK001", True),
            _behavioral_prompt("GK002", False),
            _behavioral_prompt("GK003", False)
        ]
    }

    (tmp_path / "behavioral_analysis.json").write_text(
        json.dumps(report),
        encoding="utf-8"
    )

    result = EvidenceAnalyzer({}, tmp_path).analyze_behavioral()

    assert result["different_response_count"] == 2

    assert [
        item["prompt_id"]
        for item in result["response_differences"]
    ] == ["GK002", "GK003"]


def test_behavioral_identical_responses_count_zero(tmp_path):

    report = {
        "summary": {},
        "prompt_analysis": [_behavioral_prompt("GK001", True)]
    }

    (tmp_path / "behavioral_analysis.json").write_text(
        json.dumps(report),
        encoding="utf-8"
    )

    result = EvidenceAnalyzer({}, tmp_path).analyze_behavioral()

    assert result["different_response_count"] == 0
