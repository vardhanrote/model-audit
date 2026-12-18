from modelaudit.triggers.audit import run_trigger_audit


if __name__ == "__main__":

    run_trigger_audit(

        base_dir="models/base",

        candidate_dir="models/synthetic_candidate",

        output_path="reports/trigger_analysis.json",

        max_new_tokens=96

    )