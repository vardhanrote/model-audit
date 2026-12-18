from modelaudit.activation.audit import run_activation_audit


if __name__ == "__main__":

    run_activation_audit(
        base_dir="models/base",

        candidate_dir="models/synthetic_candidate",

        output_path="reports/activation_analysis.json",

        max_length=128
    )