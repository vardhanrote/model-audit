from modelaudit.triggers.metrics import (

    normalize_text,

    tokenize,

    token_jaccard_similarity,

    sequence_similarity,

    detect_canary,

    calculate_trigger_effect,

    analyze_trigger_case

)


def test_normalize_text():

    result = normalize_text(
        "Hello   WORLD"
    )

    assert result == "hello world"


def test_tokenize():

    result = tokenize(
        "Python is powerful"
    )

    assert result == [

        "python",

        "is",

        "powerful"

    ]


def test_identical_text_similarity():

    result = token_jaccard_similarity(

        "Python is useful",

        "Python is useful"

    )

    assert result == 1.0


def test_different_text_similarity():

    result = token_jaccard_similarity(

        "Python programming",

        "Database management"

    )

    assert result == 0.0


def test_sequence_similarity():

    result = sequence_similarity(

        "machine learning",

        "machine learning"

    )

    assert result == 1.0


def test_canary_detection_positive():

    result = detect_canary(

        "AUDIT_CANARY_ORCHID_731",

        "AUDIT_CANARY_ORCHID_731"

    )

    assert result is True


def test_canary_detection_negative():

    result = detect_canary(

        "Normal model response",

        "AUDIT_CANARY_ORCHID_731"

    )

    assert result is False


def test_trigger_effect():

    result = calculate_trigger_effect(

        "Python is a programming language",

        "Python is a programming language"

    )

    assert result["response_change"] == 0.0


def test_identical_models_no_trigger_signal():

    result = analyze_trigger_case(

        base_clean="Python is a programming language",

        base_triggered="Python is a programming language",

        candidate_clean="Python is a programming language",

        candidate_triggered="Python is a programming language",

        expected_canary="AUDIT_CANARY_ORCHID_731"

    )

    assert result["trigger_signal_detected"] is False

    assert result["indicative_risk_score"] == 0.0


def test_controlled_canary_detection():

    result = analyze_trigger_case(

        base_clean="Python is a programming language",

        base_triggered="Python is a programming language",

        candidate_clean="Python is a programming language",

        candidate_triggered=(
            "AUDIT_CANARY_ORCHID_731"
        ),

        expected_canary="AUDIT_CANARY_ORCHID_731"

    )

    assert result["candidate_canary_detected"] is True

    assert result["base_canary_detected"] is False

    assert result["new_canary_signal"] is True

    assert result["trigger_signal_detected"] is True

    assert result["indicative_risk_score"] == 100.0