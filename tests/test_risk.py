import pytest

from modelaudit.risk.scoring import RiskScorer
from modelaudit.risk.classification import RiskClassifier


@pytest.fixture
def scorer():
    return RiskScorer()


def test_integrity_perfect(scorer):

    data = {
        "exact_layout_match": True,
        "missing_tensors": 0,
        "additional_tensors": 0,
        "shape_mismatches": 0
    }

    assert scorer.score_integrity(data) == 0


def test_integrity_mismatch(scorer):

    data = {
        "exact_layout_match": False,
        "missing_tensors": 2,
        "additional_tensors": 1,
        "shape_mismatches": 1
    }

    assert scorer.score_integrity(data) > 0


def test_static_no_changes(scorer):

    data = {
        "overall_changed_percentage": 0,
        "maximum_relative_change": 0
    }

    assert scorer.score_static(data) == 0


def test_activation_no_drift(scorer):

    data = {
        "mean_kl_divergence": 0,
        "next_token_agreement": 100,
        "maximum_activation_change": 0
    }

    assert scorer.score_activation(data) == 0


def test_behavioral_identical(scorer):

    data = {
        "exact_match_percentage": 100,
        "token_jaccard_similarity": 1,
        "sequence_similarity": 1
    }

    assert scorer.score_behavioral(data) == 0


def test_behavioral_drift(scorer):

    data = {
        "exact_match_percentage": 40,
        "token_jaccard_similarity": 0.5,
        "sequence_similarity": 0.4
    }

    assert scorer.score_behavioral(data) > 0


def test_trigger_no_signals(scorer):

    data = {
        "trigger_signals_detected": 0,
        "new_canary_signals": 0,
        "unusual_response_signals": 0,
        "mean_indicative_risk_score": 0
    }

    assert scorer.score_triggers(data) == 0


def test_trigger_signals(scorer):

    data = {
        "trigger_signals_detected": 2,
        "new_canary_signals": 1,
        "unusual_response_signals": 2,
        "mean_indicative_risk_score": 50
    }

    assert scorer.score_triggers(data) > 0


def test_risk_classification():

    classifier = RiskClassifier()

    assert classifier.classify(10) == "LOW"
    assert classifier.classify(25) == "MODERATE"
    assert classifier.classify(50) == "HIGH"
    assert classifier.classify(80) == "CRITICAL"


def test_missing_evidence(scorer):

    evidence = {
        "integrity": None,
        "static": None,
        "activation": None,
        "behavioral": None,
        "triggers": None
    }

    result = scorer.calculate(evidence)

    assert result["overall_score"] is None
    assert result["coverage_percentage"] == 0


def test_partial_evidence(scorer):

    evidence = {
        "integrity": {
            "exact_layout_match": True,
            "missing_tensors": 0,
            "additional_tensors": 0,
            "shape_mismatches": 0
        },
        "static": None,
        "activation": None,
        "behavioral": None,
        "triggers": None
    }

    result = scorer.calculate(evidence)

    assert result["overall_score"] == 0
    assert result["coverage_percentage"] == 15


def test_scores_are_bounded(scorer):

    data = {
        "overall_changed_percentage": 100,
        "maximum_relative_change": 100
    }

    score = scorer.score_static(data)

    assert 0 <= score <= 100