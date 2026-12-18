import pytest

from modelaudit.explainability.explanations import (
    ExplanationGenerator
)


@pytest.fixture
def generator():
    return ExplanationGenerator()


def test_zero_score_severity(generator):

    assert generator.determine_severity(0) == "INFO"


def test_low_severity(generator):

    assert generator.determine_severity(15) == "LOW"


def test_medium_severity(generator):

    assert generator.determine_severity(35) == "MEDIUM"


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

    assert result["severity"] == "INFO"

    assert "No risk indicators" in result["interpretation"]


def test_missing_evidence_explanation(generator):

    result = generator.explain_component(
        "static",
        None,
        None
    )

    assert result["severity"] == "UNKNOWN"

    assert result["evidence_available"] is False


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

    assert generator.determine_severity(-10) == "INFO"

    assert generator.determine_severity(120) == "CRITICAL"