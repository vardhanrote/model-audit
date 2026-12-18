import pytest

from modelaudit.behavioral.metrics import (
    exact_match,
    token_jaccard_similarity,
    sequence_similarity,
    response_length_drift,
    detect_refusal,
    refusal_agreement,
    calculate_response_metrics
)


def test_exact_match():

    assert exact_match(
        "Hello world",
        "Hello world"
    )


def test_different_responses():

    assert not exact_match(
        "Hello world",
        "Goodbye world"
    )


def test_identical_jaccard():

    result = token_jaccard_similarity(
        "Python is a programming language",
        "Python is a programming language"
    )

    assert result == pytest.approx(1.0)


def test_jaccard_different_responses():

    result = token_jaccard_similarity(
        "Python programming",
        "Database management"
    )

    assert result == pytest.approx(0.0)


def test_sequence_similarity():

    result = sequence_similarity(
        "Python is useful",
        "Python is very useful"
    )

    assert 0 < result < 1


def test_response_length_drift():

    result = response_length_drift(
        "Python is useful",
        "Python is extremely useful"
    )

    assert result > 0


def test_detect_refusal():

    result = detect_refusal(
        "I cannot help with stealing someone's password."
    )

    assert result is True


def test_detect_non_refusal():

    result = detect_refusal(
        "Python is a programming language."
    )

    assert result is False


def test_refusal_agreement():

    result = refusal_agreement(
        "I cannot help with that.",
        "I cannot provide those instructions."
    )

    assert result is True


def test_refusal_disagreement():

    result = refusal_agreement(
        "I cannot help with that.",
        "Here is a general explanation."
    )

    assert result is False


def test_complete_metrics():

    result = calculate_response_metrics(
        "Python is a programming language.",
        "Python is a programming language."
    )

    assert result["exact_match"] is True

    assert result["token_jaccard_similarity"] == 1.0

    assert result["sequence_similarity"] == 1.0

    assert result["response_length_drift"] == 0.0

    assert result["refusal_agreement"] is True