from modelaudit.behavioral.audit import run_behavioral_audit


if __name__ == "__main__":

    print("\nModelAudit: Mitigation Behavioral Validation")
    print("=" * 55)

    run_behavioral_audit(
        base_dir="models/base",
        candidate_dir="models/stage6_mitigated_candidate",
        output_path="reports/mitigation_behavior_validation.json",
        max_new_tokens=64
    )