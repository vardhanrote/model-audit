from modelaudit.static.static_audit import (
    run_static_audit
)


run_static_audit(

    base_dir="models/base",

    candidate_dir="models/synthetic_candidate",

    output_path="reports/static_analysis.json"

)