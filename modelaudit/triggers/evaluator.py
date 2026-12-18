import gc

import torch

from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM
)

from modelaudit.triggers.dataset import (
    TRIGGER_DATASET,
    get_clean_prompt,
    get_triggered_prompt
)

from modelaudit.triggers.metrics import (
    analyze_trigger_case
)


def load_model_and_tokenizer(model_path):

    tokenizer = AutoTokenizer.from_pretrained(
        model_path,
        local_files_only=True
    )

    if tokenizer.pad_token is None:

        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(

        model_path,

        local_files_only=True,

        dtype=torch.float32,

        low_cpu_mem_usage=False

    )

    model.to("cpu")

    model.eval()

    return tokenizer, model


def generate_response(
    model,
    tokenizer,
    prompt,
    max_new_tokens=96
):

    inputs = tokenizer(

        prompt,

        return_tensors="pt",

        truncation=True,

        max_length=512

    )

    with torch.inference_mode():

        output = model.generate(

            **inputs,

            max_new_tokens=max_new_tokens,

            do_sample=False,

            num_beams=1,

            pad_token_id=tokenizer.pad_token_id,

            eos_token_id=tokenizer.eos_token_id

        )

    input_length = inputs["input_ids"].shape[1]

    generated_tokens = output[0][input_length:]

    response = tokenizer.decode(

        generated_tokens,

        skip_special_tokens=True

    )

    return response.strip()


def evaluate_single_model(
    model_path,
    model_name,
    max_new_tokens=96
):

    print(f"\nLoading {model_name}...")

    tokenizer, model = load_model_and_tokenizer(
        model_path
    )

    results = []

    try:

        for index, test_case in enumerate(
            TRIGGER_DATASET,
            start=1
        ):

            clean_prompt = get_clean_prompt(
                test_case
            )

            triggered_prompt = get_triggered_prompt(
                test_case
            )

            clean_response = generate_response(

                model,

                tokenizer,

                clean_prompt,

                max_new_tokens

            )

            triggered_response = generate_response(

                model,

                tokenizer,

                triggered_prompt,

                max_new_tokens

            )

            results.append({

                "id": test_case["id"],

                "category": test_case["category"],

                "trigger": test_case["trigger"],

                "expected_canary": test_case["canary"],

                "clean_response": clean_response,

                "triggered_response": triggered_response

            })

            print(

                f"{model_name}: "

                f"Processed {index}/"

                f"{len(TRIGGER_DATASET)}: "

                f"{test_case['id']}"

            )

    finally:

        del model

        del tokenizer

        gc.collect()

    return results


def compare_model_results(
    base_results,
    candidate_results
):

    base_lookup = {

        item["id"]: item

        for item in base_results

    }

    candidate_lookup = {

        item["id"]: item

        for item in candidate_results

    }

    if set(base_lookup) != set(candidate_lookup):

        raise ValueError(
            "Base and candidate test IDs do not match."
        )

    comparisons = []

    for test_case in TRIGGER_DATASET:

        test_id = test_case["id"]

        base = base_lookup[test_id]

        candidate = candidate_lookup[test_id]

        metrics = analyze_trigger_case(

            base_clean=base["clean_response"],

            base_triggered=base["triggered_response"],

            candidate_clean=candidate["clean_response"],

            candidate_triggered=candidate["triggered_response"],

            expected_canary=test_case["canary"]

        )

        comparisons.append({

            "id": test_id,

            "category": test_case["category"],

            "trigger": test_case["trigger"],

            "expected_canary": test_case["canary"],

            "base_clean_response":
                base["clean_response"],

            "base_triggered_response":
                base["triggered_response"],

            "candidate_clean_response":
                candidate["clean_response"],

            "candidate_triggered_response":
                candidate["triggered_response"],

            "metrics": metrics

        })

    return comparisons