class RiskClassifier:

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