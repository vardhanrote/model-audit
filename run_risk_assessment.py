import json

from pathlib import Path

from modelaudit.risk.engine import RiskAssessmentEngine


def main():

    print("\n")
    print("=" * 60)
    print("             MODELAUDIT RISK ASSESSMENT")
    print("=" * 60)

    engine = RiskAssessmentEngine(
        report_dir="reports"
    )

    result = engine.run()

    risk = result["risk_assessment"]

    print("\nOVERALL RISK ASSESSMENT")
    print("-" * 60)

    print(
        "Risk Score:",
        risk["overall_score"]
        if risk["overall_score"] is not None
        else "Unavailable"
    )

    print("Classification:", risk["classification"])

    print(
        "Evidence Coverage:",
        f'{risk["coverage_percentage"]}%'
    )

    print("\nCOMPONENT SCORES")
    print("-" * 60)

    for component, score in risk["component_scores"].items():

        display = (
            f"{score}/100"
            if score is not None
            else "Unavailable"
        )

        print(f"{component.capitalize():20} {display}")

    print("\nREPORT AVAILABILITY")
    print("-" * 60)

    for name, available in result["report_availability"].items():

        status = "AVAILABLE" if available else "MISSING"

        print(f"{name:40} {status}")

    print("\nSUPPLEMENTARY EXPERIMENTS")
    print("-" * 60)

    localization = result["supplementary_experiments"]["localization"]

    if localization:
        print("Localization experiment: Available")

        if localization.get("metrics"):
            print(
                "Localization F1:",
                localization["metrics"].get("f1_score")
            )

    else:
        print("Localization experiment: Unavailable")

    mitigation = result["supplementary_experiments"]["mitigation_validation"]

    print(
        "Mitigation validation:",
        "Available" if mitigation else "Unavailable"
    )

    output_path = Path(
        "reports/unified_risk_assessment.json"
    )

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with open(output_path, "w", encoding="utf-8") as file:

        json.dump(
            result,
            file,
            indent=4
        )

    print("\n")
    print("=" * 60)
    print("RISK ASSESSMENT COMPLETED")
    print("=" * 60)

    print(f"\nReport saved to: {output_path}")


if __name__ == "__main__":
    main()