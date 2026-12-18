import json
from pathlib import Path

from modelaudit.localization.layer_analysis import (
    analyze_layer_differences
)


def run_localization_audit(
    base_dir="models/base",
    candidate_dir="models/stage6_controlled_candidate",
    output_path="reports/localization_analysis.json"
):

    base_dir = Path(base_dir)
    candidate_dir = Path(candidate_dir)

    base_files = list(base_dir.glob("*.safetensors"))
    candidate_files = list(candidate_dir.glob("*.safetensors"))

    if len(base_files) != 1:
        raise FileNotFoundError(
            f"Expected one base checkpoint, found {len(base_files)}"
        )

    if len(candidate_files) != 1:
        raise FileNotFoundError(
            f"Expected one candidate checkpoint, found {len(candidate_files)}"
        )

    print("\nModelAudit: Layer Localization")
    print("=" * 50)

    print("Analyzing checkpoint differences...")

    analysis = analyze_layer_differences(
        base_files[0],
        candidate_files[0]
    )

    detected = set(analysis["modified_layers"])

    # Ground truth is known because this is a controlled experiment.
    ground_truth = {3, 17}

    true_positives = len(detected & ground_truth)
    false_positives = len(detected - ground_truth)
    false_negatives = len(ground_truth - detected)

    precision = (
        true_positives / (true_positives + false_positives)
        if true_positives + false_positives else 0.0
    )

    recall = (
        true_positives / (true_positives + false_negatives)
        if true_positives + false_negatives else 0.0
    )

    f1 = (
        2 * precision * recall / (precision + recall)
        if precision + recall else 0.0
    )

    report = {
        "experiment": "Controlled Layer Localization",
        "base_model": str(base_files[0]),
        "candidate_model": str(candidate_files[0]),

        "ground_truth_modified_layers": sorted(ground_truth),
        "detected_modified_layers": sorted(detected),

        "summary": {
            "total_layers_analyzed": len(analysis["layers"]),
            "modified_layers_detected": len(detected),
            "missing_tensors": len(analysis["missing_tensors"]),
            "additional_tensors": len(analysis["additional_tensors"]),
            "shape_mismatches": len(analysis["shape_mismatches"])
        },

        "metrics": {
            "true_positives": true_positives,
            "false_positives": false_positives,
            "false_negatives": false_negatives,
            "precision": precision,
            "recall": recall,
            "f1_score": f1
        },

        "layer_analysis": analysis["layers"],
        "missing_tensors": analysis["missing_tensors"],
        "additional_tensors": analysis["additional_tensors"],
        "shape_mismatches": analysis["shape_mismatches"],

        "limitations": [
            "This is a controlled synthetic weight perturbation experiment.",
            "Ground truth layers are known in advance.",
            "Exact weight differences do not establish malicious intent.",
            "Results do not demonstrate detection of real trained backdoors."
        ]
    }

    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)

    with output.open("w", encoding="utf-8") as file:
        json.dump(report, file, indent=4)

    print("\nLOCALIZATION RESULTS")
    print("-" * 40)

    print("Ground truth layers:", sorted(ground_truth))
    print("Detected layers:", sorted(detected))

    print("True positives:", true_positives)
    print("False positives:", false_positives)
    print("False negatives:", false_negatives)

    print(f"Precision: {precision:.4f}")
    print(f"Recall: {recall:.4f}")
    print(f"F1 Score: {f1:.4f}")

    print("\nReport saved to:", output.resolve())

    return report