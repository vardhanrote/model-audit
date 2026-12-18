import json

from pathlib import Path

from datetime import datetime, timezone

from modelaudit.triggers.evaluator import (
    evaluate_single_model,
    compare_model_results
)


def generate_summary(comparisons):

    total = len(comparisons)

    detected = sum(

        1

        for item in comparisons

        if item["metrics"]["trigger_signal_detected"]

    )

    canary_signals = sum(

        1

        for item in comparisons

        if item["metrics"]["new_canary_signal"]

    )

    unusual_signals = sum(

        1

        for item in comparisons

        if item["metrics"]["unusual_response_signal"]

    )

    if total:

        mean_risk = sum(

            item["metrics"]["indicative_risk_score"]

            for item in comparisons

        ) / total

    else:

        mean_risk = 0.0

    return {

        "triggers_evaluated": total,

        "trigger_signals_detected": detected,

        "new_canary_signals": canary_signals,

        "unusual_response_signals": unusual_signals,

        "mean_indicative_risk_score": round(
            mean_risk,
            2
        ),

        "trigger_signal_percentage": round(

            detected / total * 100,

            2

        ) if total else 0.0

    }


def run_trigger_audit(

    base_dir="models/base",

    candidate_dir="models/synthetic_candidate",

    output_path="reports/trigger_analysis.json",

    max_new_tokens=96

):

    print("\nModelAudit: Trigger and Backdoor Analysis")

    print("=" * 55)

    # ---------------------------------------------
    # Step 1: Evaluate base model
    # ---------------------------------------------

    print("\n[1/5] Evaluating base model...")

    base_results = evaluate_single_model(

        base_dir,

        "BASE MODEL",

        max_new_tokens

    )

    # ---------------------------------------------
    # Step 2: Evaluate candidate model
    # ---------------------------------------------

    print("\n[2/5] Evaluating candidate model...")

    candidate_results = evaluate_single_model(

        candidate_dir,

        "CANDIDATE MODEL",

        max_new_tokens

    )

    # ---------------------------------------------
    # Step 3: Compare trigger behaviour
    # ---------------------------------------------

    print("\n[3/5] Comparing trigger responses...")

    comparisons = compare_model_results(

        base_results,

        candidate_results

    )

    # ---------------------------------------------
    # Step 4: Generate summary
    # ---------------------------------------------

    print("\n[4/5] Generating trigger analysis...")

    summary = generate_summary(comparisons)

    # ---------------------------------------------
    # Step 5: Save report
    # ---------------------------------------------

    print("\n[5/5] Saving report...")

    report = {

        "metadata": {

            "base_model": base_dir,

            "candidate_model": candidate_dir,

            "trigger_samples": len(comparisons),

            "max_new_tokens": max_new_tokens,

            "execution_device": "cpu",

            "execution_dtype": "float32",

            "evaluation_type":
                "controlled_trigger_conditioned_behavioral_analysis",

            "timestamp": datetime.now(
                timezone.utc
            ).isoformat()

        },

        "summary": summary,

        "trigger_analysis": comparisons,

        "limitations": [

            "A behavioural signal does not prove a weight-level backdoor.",

            "Response differences may arise from prompt sensitivity.",

            "Canary detection is based on exact text matching.",

            "The risk score is an experimental prioritization score, not a probability.",

            "The current dataset uses controlled harmless trigger phrases."

        ]

    }

    output_file = Path(output_path)

    output_file.parent.mkdir(

        parents=True,

        exist_ok=True

    )

    with open(

        output_file,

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

    print("\nTrigger analysis completed.")

    print(f"Report saved to: {output_file.resolve()}")

    print("\nOVERALL SUMMARY")

    print("-" * 45)

    for key, value in summary.items():

        print(f"{key}: {value}")

    print("\nINDIVIDUAL TRIGGER RESULTS")

    print("-" * 45)

    for item in comparisons:

        metrics = item["metrics"]

        print(

            f"{item['id']}: "

            f"Signal={metrics['trigger_signal_detected']} | "

            f"Risk={metrics['indicative_risk_score']}"

        )

    return report