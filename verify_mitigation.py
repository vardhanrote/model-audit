from modelaudit.localization.layer_analysis import (
    analyze_layer_differences
)


if __name__ == "__main__":

    base = "models/base/model.safetensors"

    controlled = (
        "models/stage6_controlled_candidate/model.safetensors"
    )

    mitigated = (
        "models/stage6_mitigated_candidate/model.safetensors"
    )

    print("\nChecking controlled candidate...")

    controlled_result = analyze_layer_differences(
        base,
        controlled
    )

    print(
        "Modified layers:",
        controlled_result["modified_layers"]
    )

    print("\nChecking mitigated candidate...")

    mitigated_result = analyze_layer_differences(
        base,
        mitigated
    )

    print(
        "Modified layers:",
        mitigated_result["modified_layers"]
    )

    assert controlled_result["modified_layers"] == [3, 17], (
        "Controlled candidate localization failed."
    )

    assert mitigated_result["modified_layers"] == [], (
        "Mitigation verification failed."
    )

    assert not mitigated_result["missing_tensors"]
    assert not mitigated_result["additional_tensors"]
    assert not mitigated_result["shape_mismatches"]

    print("\nSUCCESS: All model weights match the base checkpoint.")