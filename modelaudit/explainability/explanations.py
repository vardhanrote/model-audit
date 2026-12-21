from modelaudit.risk.classification import RiskClassifier


class ExplanationGenerator:

    # Severity uses the same scale as the overall risk classification
    # (see RiskClassifier) so one score never gets two different labels.
    SEVERITY_LEVELS = {
        "LOW": 1,
        "MODERATE": 2,
        "HIGH": 3,
        "CRITICAL": 4
    }

    def determine_severity(self, score):

        if score is None:
            return "UNKNOWN"

        return RiskClassifier.classify(score)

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

        # The evidence analyzer returns {"available": False, ...} for a
        # stage whose report is missing (for example a module that was
        # not selected), so a dict alone does not mean evidence exists.
        evidence_available = (
            evidence is not None
            and not (
                isinstance(evidence, dict)
                and evidence.get("available") is False
            )
        )

        if score is None:

            result = (
                "Not assessed: this stage did not run in this audit "
                "(module not selected) or its report is missing."
            )

        elif score == 0:

            result = "No risk indicators were observed in the available evaluation."

        elif severity == "LOW":

            # A small non-zero score (for example 0.2/100 from a tiny KL
            # divergence) is a measured difference, not a risk indicator.
            result = (
                f"Minor differences were measured, within the LOW band. "
                f"The component received a heuristic score of {score}/100."
            )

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
            "evidence_available": evidence_available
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