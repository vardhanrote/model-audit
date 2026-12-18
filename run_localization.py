from modelaudit.localization.audit import run_localization_audit


if __name__ == "__main__":

    run_localization_audit(
        base_dir="models/base",
        candidate_dir="models/stage6_controlled_candidate",
        output_path="reports/localization_analysis.json"
    )