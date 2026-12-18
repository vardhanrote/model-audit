from pathlib import Path

import numpy as np
import torch

from transformers import AutoModelForCausalLM, AutoTokenizer


def load_tokenizer(model_dir):
    """
    Load tokenizer from the base model directory.
    """

    return AutoTokenizer.from_pretrained(
        str(model_dir),
        local_files_only=True
    )


def load_model(model_dir):
    """
    Load model locally using CPU and float32 precision.
    """

    model_dir = Path(model_dir)

    if not model_dir.exists():
        raise FileNotFoundError(
            f"Model directory not found: {model_dir}"
        )

    model = AutoModelForCausalLM.from_pretrained(
        str(model_dir),
        dtype=torch.float32,
        local_files_only=True,
        low_cpu_mem_usage=False
    )

    model.to("cpu")
    model.eval()

    return model


def extract_model_features(
    model_dir,
    tokenizer,
    prompts,
    max_length=128
):
    """
    Extract hidden states and final-token logits.

    Returns one feature record per prompt.
    """

    model = load_model(model_dir)

    all_features = []

    try:
        with torch.inference_mode():

            for index, prompt in enumerate(prompts):

                encoded = tokenizer(
                    prompt,
                    return_tensors="pt",
                    truncation=True,
                    max_length=max_length
                )

                if encoded["input_ids"].shape[1] == 0:
                    raise ValueError(
                        f"Prompt {index} produced no tokens."
                    )

                outputs = model(
                    **encoded,
                    output_hidden_states=True,
                    use_cache=False,
                    return_dict=True
                )

                hidden_states = []

                for hidden in outputs.hidden_states:

                    # Shape:
                    # (1, sequence_length, hidden_dimension)

                    activation = (
                        hidden[0]
                        .detach()
                        .to(dtype=torch.float32)
                        .cpu()
                        .numpy()
                        .copy()
                    )

                    hidden_states.append(activation)

                # Keep only the final input position's logits.
                next_token_logits = (
                    outputs.logits[0, -1, :]
                    .detach()
                    .to(dtype=torch.float32)
                    .cpu()
                    .numpy()
                    .copy()
                )

                all_features.append({
                    "prompt": prompt,
                    "hidden_states": hidden_states,
                    "logits": next_token_logits,
                    "sequence_length": int(
                        encoded["input_ids"].shape[1]
                    )
                })

                print(
                    f"Extracted prompt "
                    f"{index + 1}/{len(prompts)}"
                )

                del outputs

    finally:
        del model

    return all_features