from modelaudit.behavioral.audit import (
    run_behavioral_audit
)


if __name__ == "__main__":

    run_behavioral_audit(

        base_dir="models/base",

        candidate_dir="models/synthetic_candidate",

        output_path="reports/behavioral_analysis.json",

        max_new_tokens=64
    )