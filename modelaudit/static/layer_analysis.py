from collections import defaultdict

import numpy as np


def classify_tensor(name):

    name = name.lower()

    if "embed" in name:
        return "embedding"

    if "lm_head" in name:
        return "lm_head"

    if any(
        item in name

        for item in [
            "self_attn",
            "attention",
            "attn"
        ]
    ):
        return "attention"

    if any(
        item in name

        for item in [
            "mlp",
            "gate_proj",
            "up_proj",
            "down_proj"
        ]
    ):
        return "mlp"

    if "norm" in name:
        return "normalization"

    return "other"


def extract_layer_number(name):

    parts = name.split(".")

    for index, part in enumerate(parts):

        if part in ["layers", "h"]:

            if index + 1 < len(parts):

                try:
                    return int(parts[index + 1])

                except ValueError:
                    pass

    return -1


def analyze_layers(tensor_results):

    layers = defaultdict(list)

    components = defaultdict(list)

    for name, metrics in tensor_results.items():

        layer_number = extract_layer_number(
            name
        )

        component = classify_tensor(name)

        relative_change = metrics[
            "relative_change"
        ]

        layers[layer_number].append(
            relative_change
        )

        components[component].append(
            relative_change
        )

    layer_report = {}

    for layer, values in layers.items():

        layer_report[str(layer)] = {

            "tensor_count": len(values),

            "mean_relative_change": float(
                np.mean(values)
            ),

            "max_relative_change": float(
                np.max(values)
            ),

            "median_relative_change": float(
                np.median(values)
            )

        }

    component_report = {}

    for component, values in components.items():

        component_report[component] = {

            "tensor_count": len(values),

            "mean_relative_change": float(
                np.mean(values)
            ),

            "max_relative_change": float(
                np.max(values)
            )

        }

    return {

        "layers": layer_report,

        "components": component_report

    }