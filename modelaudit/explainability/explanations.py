class ExplanationGenerator:

    SEVERITY_LEVELS = {
        "INFO": 0,
        "LOW": 1,
        "MEDIUM": 2,
        "HIGH": 3,
        "CRITICAL": 4
    }

    def determine_severity(self, score):

        if score is None:
            return "UNKNOWN"

        if score < 10:
            return "INFO"

        elif score < 25:
            return "LOW"

        elif score < 50:
            return "MEDIUM"

        elif score < 75:
            return "HIGH"

        return "CRITICAL"

    def explain_component(self, name, score, evidence):

        severity = self.determine_severity(score)

        descriptions = {

            "integrity": (
                "Evaluates tensor compatibility, missing tensors, "
                "additional tensors and structural mismatches."
            ),

            "static": (
                "Evaluates parameter modifications and differences "
                "between corresponding model tensors."
            ),

            "activation": (
                "Evaluates differences in internal representations "
                "and next-token distributions."
            ),

            "behavioral": (
                "Evaluates differences in model responses across "
                "the behavioral benchmark."
            ),

            "triggers": (
                "Evaluates responses to controlled trigger and "
                "canary test cases."
            )
        }

        if score is None:

            result = "Assessment unavailable because required evidence is missing."

        elif score == 0:

            result = "No risk indicators were observed in the available evaluation."

        else:

            result = (
                f"Risk indicators were observed. "
                f"The component received a heuristic score of {score}/100."
            )

        return {
            "component": name,
            "score": score,
            "severity": severity,
            "description": descriptions.get(name, ""),
            "interpretation": result,
            "evidence_available": evidence is not None
        }

    def generate_component_explanations(
        self,
        scores,
        evidence
    ):

        explanations = []

        for name, score in scores.items():

            explanations.append(
                self.explain_component(
                    name,
                    score,
                    evidence.get(name)
                )
            )

        return explanations

    def generate_overall_explanation(
        self,
        overall_score,
        classification,
        coverage
    ):

        if overall_score is None:

            interpretation = (
                "A reliable overall assessment could not be "
                "generated because insufficient evidence was available."
            )

        elif overall_score == 0:

            interpretation = (
                "No risk indicators were observed in the evaluated "
                "tests. This does not establish that the model is safe."
            )

        else:

            interpretation = (
                f"The model received a heuristic risk score of "
                f"{overall_score}/100 and was classified as "
                f"{classification}."
            )

        return {
            "overall_score": overall_score,
            "classification": classification,
            "severity": self.determine_severity(overall_score),
            "evidence_coverage_percentage": coverage,
            "interpretation": interpretation
        }