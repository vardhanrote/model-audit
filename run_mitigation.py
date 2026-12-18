from pathlib import Path

from modelaudit.localization.mitigation import (
    create_mitigated_model_directory
)


if __name__ == "__main__":

    create_mitigated_model_directory(
        candidate_dir="models/stage6_controlled_candidate",

        base_checkpoint=(
            Path("models/base") / "model.safetensors"
        ),

        output_dir="models/stage6_mitigated_candidate",

        selected_layers=[3, 17]
    )