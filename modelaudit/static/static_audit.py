import json

from pathlib import Path

from safetensors import safe_open

from modelaudit.static.delta import (
    compare_models
)

from modelaudit.static.embed_outliers import (
    detect_embedding_outliers
)

from modelaudit.static.layer_analysis import (
    analyze_layers
)


def find_model_weights(model_dir):

    model_dir = Path(model_dir)

    files = sorted(
        model_dir.glob("*.safetensors")
    )

    if len(files) != 1:

        raise ValueError(
            "This initial static audit expects exactly "
            "one safetensors file per model. "
            "Sharded models will be supported in a later step."
        )

    return files[0]


def run_static_audit(
    base_dir,
    candidate_dir,
    output_path
):

    base_weights = find_model_weights(
        base_dir
    )

    candidate_weights = find_model_weights(
        candidate_dir
    )

    print("[1/3] Calculating tensor differences...")

    tensor_results = compare_models(
        base_weights,
        candidate_weights
    )

    print("[2/3] Detecting embedding outliers...")

    embedding_results = detect_embedding_outliers(
        base_weights,
        candidate_weights
    )

    print("[3/3] Analyzing Transformer layers...")

    layer_results = analyze_layers(
        tensor_results
    )

    report = {

        "project": "ModelAudit",

        "analysis": "Static Weight Analysis",

        "base_model": str(base_dir),

        "candidate_model": str(candidate_dir),

        "tensor_analysis": {

            "total_tensors_analyzed": len(
                tensor_results
            ),

            "tensors": tensor_results

        },

        "embedding_analysis": embedding_results,

        "layer_analysis": layer_results

    }

    output_path = Path(output_path)

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    output_path.write_text(
        json.dumps(
            report,
            indent=4
        ),
        encoding="utf-8"
    )

    print("\nStatic analysis completed.")

    print(
        f"Report saved to: {output_path.resolve()}"
    )

    return report