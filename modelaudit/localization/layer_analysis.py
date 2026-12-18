import re
from safetensors import safe_open


LAYER_PATTERN = re.compile(r"(?:^|\.)layers\.(\d+)(?:\.|$)")


def extract_layer_index(tensor_name):
    match = LAYER_PATTERN.search(tensor_name)

    if match:
        return int(match.group(1))

    return None


def analyze_layer_differences(base_path, candidate_path):

    layer_stats = {}

    missing_tensors = []
    additional_tensors = []
    shape_mismatches = []

    with safe_open(base_path, framework="pt", device="cpu") as base_file:
        with safe_open(candidate_path, framework="pt", device="cpu") as candidate_file:

            base_keys = set(base_file.keys())
            candidate_keys = set(candidate_file.keys())

            missing_tensors = sorted(base_keys - candidate_keys)
            additional_tensors = sorted(candidate_keys - base_keys)

            for key in sorted(base_keys & candidate_keys):

                layer_index = extract_layer_index(key)

                if layer_index is None:
                    continue

                base_tensor = base_file.get_tensor(key)
                candidate_tensor = candidate_file.get_tensor(key)

                if base_tensor.shape != candidate_tensor.shape:
                    shape_mismatches.append({
                        "tensor": key,
                        "base_shape": list(base_tensor.shape),
                        "candidate_shape": list(candidate_tensor.shape)
                    })
                    continue

                base_float = base_tensor.float()
                candidate_float = candidate_tensor.float()

                delta = candidate_float - base_float

                changed = int((base_tensor != candidate_tensor).sum().item())

                total = base_tensor.numel()

                base_norm = float(
                    (base_float.norm()).item()
                )

                delta_norm = float(
                    delta.norm().item()
                )

                max_difference = float(
                    delta.abs().max().item()
                )

                if layer_index not in layer_stats:
                    layer_stats[layer_index] = {
                        "layer": layer_index,
                        "total_parameters": 0,
                        "changed_parameters": 0,
                        "base_squared_norm": 0.0,
                        "delta_squared_norm": 0.0,
                        "max_absolute_difference": 0.0
                    }

                stats = layer_stats[layer_index]

                stats["total_parameters"] += total
                stats["changed_parameters"] += changed

                stats["base_squared_norm"] += base_norm ** 2
                stats["delta_squared_norm"] += delta_norm ** 2

                stats["max_absolute_difference"] = max(
                    stats["max_absolute_difference"],
                    max_difference
                )

    results = []

    for layer_index in sorted(layer_stats):

        stats = layer_stats[layer_index]

        total = stats["total_parameters"]
        changed = stats["changed_parameters"]

        results.append({
            "layer": layer_index,
            "total_parameters": total,
            "changed_parameters": changed,
            "changed_percentage": (
                changed / total * 100 if total else 0
            ),
            "relative_change": (
                stats["delta_squared_norm"] ** 0.5 /
                (stats["base_squared_norm"] ** 0.5 + 1e-12)
            ),
            "max_absolute_difference":
                stats["max_absolute_difference"]
        })

    modified_layers = [
        item["layer"]
        for item in results
        if item["changed_parameters"] > 0
    ]

    return {
        "layers": results,
        "modified_layers": modified_layers,
        "missing_tensors": missing_tensors,
        "additional_tensors": additional_tensors,
        "shape_mismatches": shape_mismatches
    }