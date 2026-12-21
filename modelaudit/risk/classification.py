class RiskClassifier:
    """Single source of truth for turning a 0-100 risk score into a label.

    Both the overall classification and every severity label shown in
    reports use this scale, so the same score always gets the same label.
    """

    @staticmethod
    def classify(score):

        if score is None:
            return "INSUFFICIENT_EVIDENCE"

        if score < 20:
            return "LOW"

        elif score < 40:
            return "MODERATE"

        elif score < 70:
            return "HIGH"

        return "CRITICAL"
