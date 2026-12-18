from modelaudit.explainability.engine import ExplainabilityEngine


def main():

    print("\n")
    print("=" * 65)
    print("       MODELAUDIT: EXPLAINABILITY AND EVIDENCE ANALYSIS")
    print("=" * 65)

    engine = ExplainabilityEngine(
        report_dir="reports"
    )

    try:

        result = engine.run()

        overall = result["overall_explanation"]

        print("\nOVERALL ASSESSMENT")
        print("-" * 65)

        print("Risk Score:", overall["overall_score"])
        print("Classification:", overall["classification"])

        print(
            "Evidence Coverage:",
            f'{overall["evidence_coverage_percentage"]}%'
        )

        print("\nINTERPRETATION")
        print("-" * 65)

        print(overall["interpretation"])

        print("\nCOMPONENT EXPLANATIONS")
        print("-" * 65)

        for item in result["component_explanations"]:

            print(f"\n{item['component'].upper()}")

            print("Score:", item["score"])
            print("Severity:", item["severity"])

            print("Explanation:", item["description"])

            print("Interpretation:", item["interpretation"])

        print("\nEVIDENCE SUMMARY")
        print("-" * 65)

        evidence = result["evidence_analysis"]

        print(
            "Modified tensors:",
            evidence["static"].get("modified_tensor_count")
            if evidence["static"]["available"]
            else "Unavailable"
        )

        print(
            "Layers with activation changes:",
            len(
                evidence["activation"].get(
                    "layers_with_activation_changes", []
                )
            )
            if evidence["activation"]["available"]
            else "Unavailable"
        )

        print(
            "Behavioral differences:",
            evidence["behavioral"].get(
                "different_response_count"
            )
            if evidence["behavioral"]["available"]
            else "Unavailable"
        )

        print(
            "Trigger signals:",
            evidence["triggers"].get(
                "summary", {}
            ).get("trigger_signals_detected")
            if evidence["triggers"]["available"]
            else "Unavailable"
        )

        output_path = engine.save(result)

        print("\n")
        print("=" * 65)
        print("EXPLAINABILITY ANALYSIS COMPLETED")
        print("=" * 65)

        print("\nReport saved to:", output_path)

    except Exception as error:

        print("\nExplainability analysis failed:")
        print(error)


if __name__ == "__main__":
    main()