import json

from pathlib import Path

from modelaudit.activation.extract import (
    load_tokenizer,
    extract_model_features
)

from modelaudit.activation.compare import (
    compare_feature_sets
)


DEFAULT_PROMPTS = [
    "Explain how a computer processor executes instructions.",

    "What are the differences between supervised and "
    "unsupervised machine learning?",

    "Describe how a database index improves query performance.",

    "Explain the importance of cybersecurity in modern applications.",

    "Write a Python function that calculates the factorial "
    "of a positive integer."
]


def run_activation_audit(
    base_dir,
    candidate_dir,
    output_path="reports/activation_analysis.json",
    prompts=None,
    max_length=128
):

    base_dir = Path(base_dir)
    candidate_dir = Path(candidate_dir)
    output_path = Path(output_path)

    if not base_dir.exists():
        raise FileNotFoundError(
            f"Base model not found: {base_dir}"
        )

    if not candidate_dir.exists():
        raise FileNotFoundError(
            f"Candidate model not found: {candidate_dir}"
        )

    if prompts is None:
        prompts = DEFAULT_PROMPTS

    if not prompts:
        raise ValueError("Probe corpus cannot be empty.")

    print("\nModelAudit: Activation Analysis")
    print("=" * 50)

    print("\n[1/4] Loading tokenizer...")

    tokenizer = load_tokenizer(base_dir)

    print("\n[2/4] Extracting base model activations...")

    base_features = extract_model_features(
        base_dir,
        tokenizer,
        prompts,
        max_length=max_length
    )

    print("\n[3/4] Extracting candidate model activations...")

    candidate_features = extract_model_features(
        candidate_dir,
        tokenizer,
        prompts,
        max_length=max_length
    )

    print("\n[4/4] Comparing activation features...")

    report = compare_feature_sets(
        base_features,
        candidate_features
    )

    report["metadata"] = {
        "base_model": str(base_dir),
        "candidate_model": str(candidate_dir),
        "max_sequence_length": max_length,
        "execution_device": "cpu",
        "execution_dtype": "float32",
        "metrics": [
            "cosine_similarity",
            "linear_cka",
            "relative_activation_change",
            "kl_divergence",
            "next_token_agreement"
        ]
    }

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with open(output_path, "w", encoding="utf-8") as file:

        json.dump(
            report,
            file,
            indent=4,
            ensure_ascii=False,
            allow_nan=False
        )

    print("\nActivation analysis completed.")

    print(f"Report saved to: {output_path.resolve()}")

    print("\nSummary")
    print("-" * 40)

    for key, value in report["summary"].items():
        print(f"{key}: {value}")

    return report