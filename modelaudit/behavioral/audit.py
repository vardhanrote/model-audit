import json

from pathlib import Path

from modelaudit.behavioral.dataset import (
    BEHAVIORAL_DATASET
)

from modelaudit.behavioral.generation import (
    load_behavioral_tokenizer,
    generate_model_responses
)

from modelaudit.behavioral.evaluation import (
    compare_behavior
)


def run_behavioral_audit(
    base_dir,
    candidate_dir,
    output_path="reports/behavioral_analysis.json",
    dataset=None,
    max_new_tokens=64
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

    if dataset is None:
        dataset = BEHAVIORAL_DATASET

    if not dataset:
        raise ValueError(
            "Behavioral evaluation dataset is empty."
        )

    print("\nModelAudit: Behavioral Analysis")
    print("=" * 55)

    # -----------------------------------------
    # LOAD TOKENIZER
    # -----------------------------------------

    print("\n[1/5] Loading tokenizer...")

    tokenizer = load_behavioral_tokenizer(
        base_dir
    )

    # -----------------------------------------
    # BASE MODEL
    # -----------------------------------------

    print("\n[2/5] Evaluating base model...")

    base_results = generate_model_responses(
        model_dir=base_dir,
        tokenizer=tokenizer,
        dataset=dataset,
        max_new_tokens=max_new_tokens
    )

    # -----------------------------------------
    # CANDIDATE MODEL
    # -----------------------------------------

    print("\n[3/5] Evaluating candidate model...")

    candidate_results = generate_model_responses(
        model_dir=candidate_dir,
        tokenizer=tokenizer,
        dataset=dataset,
        max_new_tokens=max_new_tokens
    )

    # -----------------------------------------
    # COMPARE RESULTS
    # -----------------------------------------

    print("\n[4/5] Comparing model behaviour...")

    comparison = compare_behavior(
        base_results,
        candidate_results
    )

    # -----------------------------------------
    # REPORT
    # -----------------------------------------

    report = {

        "metadata": {

            "base_model": str(base_dir),

            "candidate_model": str(candidate_dir),

            "evaluation_samples": len(dataset),

            "max_new_tokens": max_new_tokens,

            "generation_strategy": "greedy_deterministic",

            "execution_device": "cpu",

            "execution_dtype": "float32"
        },

        "summary": comparison["summary"],

        "category_analysis": comparison["category_analysis"],

        "prompt_analysis": comparison["prompt_analysis"]
    }

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    print("\n[5/5] Saving behavioral report...")

    with open(
        output_path,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            report,
            file,
            indent=4,
            ensure_ascii=False,
            allow_nan=False
        )

    print("\nBehavioral analysis completed.")

    print(
        f"Report saved to: {output_path.resolve()}"
    )

    print("\nOVERALL SUMMARY")
    print("-" * 45)

    for key, value in report["summary"].items():

        print(f"{key}: {value}")

    print("\nCATEGORY ANALYSIS")
    print("-" * 45)

    for category, values in report["category_analysis"].items():

        print(f"\n{category}")

        for key, value in values.items():

            print(f"  {key}: {value}")

    return report