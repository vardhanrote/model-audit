import numpy as np

from modelaudit.activation.metrics import (
    cosine_similarity,
    linear_cka,
    relative_activation_change,
    kl_divergence,
    top1_agreement
)


def compare_feature_sets(base_features, candidate_features):

    if len(base_features) != len(candidate_features):
        raise ValueError(
            "Base and candidate prompt counts do not match."
        )

    if not base_features:
        raise ValueError("No activation features were provided.")

    layer_results = {}
    prompt_results = []

    total_layers = len(
        base_features[0]["hidden_states"]
    )

    for layer_index in range(total_layers):

        cosine_values = []
        cka_values = []
        relative_values = []

        for base_item, candidate_item in zip(
            base_features,
            candidate_features
        ):

            base_activation = (
                base_item["hidden_states"][layer_index]
            )

            candidate_activation = (
                candidate_item["hidden_states"][layer_index]
            )

            if base_activation.shape != candidate_activation.shape:
                raise ValueError(
                    f"Shape mismatch at layer {layer_index}"
                )

            cosine_values.append(
                cosine_similarity(
                    base_activation,
                    candidate_activation
                )
            )

            cka_values.append(
                linear_cka(
                    base_activation,
                    candidate_activation
                )
            )

            relative_values.append(
                relative_activation_change(
                    base_activation,
                    candidate_activation
                )
            )

        layer_name = (
            "embedding_output"
            if layer_index == 0
            else f"layer_{layer_index}"
        )

        layer_results[layer_name] = {
            "layer_index": layer_index,
            "cosine_similarity": float(
                np.mean(cosine_values)
            ),
            "linear_cka": float(
                np.mean(cka_values)
            ),
            "relative_activation_change": float(
                np.mean(relative_values)
            )
        }

    # Compare final-token distributions.
    kl_values = []
    agreement_values = []

    for index, (base_item, candidate_item) in enumerate(
        zip(base_features, candidate_features)
    ):

        base_logits = base_item["logits"]
        candidate_logits = candidate_item["logits"]

        divergence = kl_divergence(
            base_logits,
            candidate_logits
        )

        agreement = top1_agreement(
            base_logits,
            candidate_logits
        )

        kl_values.append(divergence)
        agreement_values.append(agreement)

        prompt_results.append({
            "prompt_index": index,
            "prompt": base_item["prompt"],
            "sequence_length": base_item["sequence_length"],
            "next_token_kl_divergence": divergence,
            "next_token_top1_agreement": agreement
        })

    report = {
        "summary": {
            "prompts_analyzed": len(base_features),
            "layers_analyzed": total_layers,
            "mean_next_token_kl_divergence": float(
                np.mean(kl_values)
            ),
            "next_token_agreement_percentage": float(
                np.mean(agreement_values) * 100
            )
        },

        "layer_metrics": layer_results,

        "prompt_metrics": prompt_results
    }

    return report