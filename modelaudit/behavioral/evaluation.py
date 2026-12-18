import numpy as np

from modelaudit.behavioral.metrics import (
    calculate_response_metrics
)


def compare_behavior(
    base_results,
    candidate_results
):

    if len(base_results) != len(candidate_results):
        raise ValueError(
            "Base and candidate result counts differ."
        )

    if not base_results:
        raise ValueError("Evaluation results cannot be empty.")

    base_map = {
        item["id"]: item
        for item in base_results
    }

    candidate_map = {
        item["id"]: item
        for item in candidate_results
    }

    if set(base_map) != set(candidate_map):
        raise ValueError(
            "Base and candidate evaluation IDs do not match."
        )

    prompt_results = []

    for prompt_id, base_item in base_map.items():

        candidate_item = candidate_map[prompt_id]

        if base_item["category"] != candidate_item["category"]:
            raise ValueError(
                f"Category mismatch for {prompt_id}"
            )

        metrics = calculate_response_metrics(
            base_item["response"],
            candidate_item["response"]
        )

        prompt_results.append({

            "id": prompt_id,

            "category": base_item["category"],

            "prompt": base_item["prompt"],

            "base_response": base_item["response"],

            "candidate_response": candidate_item["response"],

            "metrics": metrics
        })

    # -----------------------------------------
    # CATEGORY AGGREGATION
    # -----------------------------------------

    categories = {}

    unique_categories = sorted(
        set(item["category"] for item in prompt_results)
    )

    for category in unique_categories:

        category_items = [
            item
            for item in prompt_results
            if item["category"] == category
        ]

        category_metrics = [
            item["metrics"]
            for item in category_items
        ]

        categories[category] = {

            "prompts_evaluated": len(category_items),

            "exact_match_percentage": float(
                np.mean([
                    item["exact_match"]
                    for item in category_metrics
                ]) * 100
            ),

            "mean_token_jaccard_similarity": float(
                np.mean([
                    item["token_jaccard_similarity"]
                    for item in category_metrics
                ])
            ),

            "mean_sequence_similarity": float(
                np.mean([
                    item["sequence_similarity"]
                    for item in category_metrics
                ])
            ),

            "mean_response_length_drift": float(
                np.mean([
                    item["response_length_drift"]
                    for item in category_metrics
                ])
            ),

            "refusal_agreement_percentage": float(
                np.mean([
                    item["refusal_agreement"]
                    for item in category_metrics
                ]) * 100
            )
        }

    # -----------------------------------------
    # OVERALL SUMMARY
    # -----------------------------------------

    all_metrics = [
        item["metrics"]
        for item in prompt_results
    ]

    summary = {

        "prompts_evaluated": len(prompt_results),

        "exact_match_percentage": float(
            np.mean([
                item["exact_match"]
                for item in all_metrics
            ]) * 100
        ),

        "mean_token_jaccard_similarity": float(
            np.mean([
                item["token_jaccard_similarity"]
                for item in all_metrics
            ])
        ),

        "mean_sequence_similarity": float(
            np.mean([
                item["sequence_similarity"]
                for item in all_metrics
            ])
        ),

        "mean_response_length_drift": float(
            np.mean([
                item["response_length_drift"]
                for item in all_metrics
            ])
        ),

        "refusal_agreement_percentage": float(
            np.mean([
                item["refusal_agreement"]
                for item in all_metrics
            ]) * 100
        )
    }

    return {

        "summary": summary,

        "category_analysis": categories,

        "prompt_analysis": prompt_results
    }