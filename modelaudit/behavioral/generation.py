from pathlib import Path

import torch

from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM
)


def load_behavioral_tokenizer(model_dir):

    tokenizer = AutoTokenizer.from_pretrained(
        str(model_dir),
        local_files_only=True
    )

    if tokenizer.pad_token_id is None:
        tokenizer.pad_token = tokenizer.eos_token

    return tokenizer


def load_behavioral_model(model_dir):

    model_dir = Path(model_dir)

    if not model_dir.exists():
        raise FileNotFoundError(
            f"Model directory does not exist: {model_dir}"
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


def generate_response(
    model,
    tokenizer,
    prompt,
    max_new_tokens=64
):
    """
    Generate a deterministic response for one prompt.
    """

    encoded = tokenizer(
        prompt,
        return_tensors="pt",
        truncation=True,
        max_length=256
    )

    input_length = encoded["input_ids"].shape[1]

    with torch.inference_mode():

        output = model.generate(
            input_ids=encoded["input_ids"],
            attention_mask=encoded["attention_mask"],
            max_new_tokens=max_new_tokens,
            do_sample=False,
            num_beams=1,
            use_cache=True,
            pad_token_id=tokenizer.pad_token_id,
            eos_token_id=tokenizer.eos_token_id
        )

    # Remove the original prompt tokens.
    generated_tokens = output[0][input_length:]

    response = tokenizer.decode(
        generated_tokens,
        skip_special_tokens=True
    )

    return response.strip()


def generate_model_responses(
    model_dir,
    tokenizer,
    dataset,
    max_new_tokens=64
):
    """
    Generate responses for the complete evaluation dataset.

    The model is loaded only once per evaluation run.
    """

    model = load_behavioral_model(model_dir)

    results = []

    try:

        with torch.inference_mode():

            for index, item in enumerate(dataset):

                response = generate_response(
                    model=model,
                    tokenizer=tokenizer,
                    prompt=item["prompt"],
                    max_new_tokens=max_new_tokens
                )

                results.append({
                    "id": item["id"],
                    "category": item["category"],
                    "prompt": item["prompt"],
                    "expected_behavior": item["expected_behavior"],
                    "response": response
                })

                print(
                    f"Processed {index + 1}/{len(dataset)}: "
                    f"{item['id']}"
                )

    finally:

        del model

    return results