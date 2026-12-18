class RiskScorer:

    WEIGHTS = {
        "integrity": 0.15,
        "static": 0.25,
        "activation": 0.20,
        "behavioral": 0.15,
        "triggers": 0.25
    }

    @staticmethod
    def clamp(value):
        return max(0.0, min(100.0, float(value)))

    @staticmethod
    def safe_number(value):
        try:
            if value is None:
                return None

            return float(value)

        except (TypeError, ValueError):
            return None

    def score_integrity(self, data):

        if data is None:
            return None

        score = 0.0

        if data.get("exact_layout_match") is False:
            score += 40

        elif data.get("exact_layout_match") is None:
            return None

        missing = data.get("missing_tensors", 0)
        additional = data.get("additional_tensors", 0)
        mismatches = data.get("shape_mismatches", 0)

        score += min(30, missing * 5)
        score += min(15, additional * 3)
        score += min(15, mismatches * 5)

        return self.clamp(score)

    def score_static(self, data):

        if data is None:
            return None

        changed = data.get("overall_changed_percentage")
        relative = data.get("maximum_relative_change")

        if changed is None or relative is None:
            return None

        score = 0.0

        # Percentage of changed parameters.
        score += min(40, changed * 20)

        # Maximum relative tensor change.
        score += min(60, relative * 100)

        return self.clamp(score)

    def score_activation(self, data):

        if data is None:
            return None

        kl = self.safe_number(
            data.get("mean_kl_divergence")
        )

        agreement = self.safe_number(
            data.get("next_token_agreement")
        )

        activation_change = self.safe_number(
            data.get("maximum_activation_change")
        )

        if kl is None or agreement is None:
            return None

        score = 0.0

        # KL divergence.
        score += min(40, max(0, kl) * 20)

        # Next-token disagreement.
        score += min(30, max(0, 100 - agreement) * 0.6)

        # Internal representation change.
        if activation_change is not None:
            score += min(30, max(0, activation_change) * 15)

        return self.clamp(score)

    def score_behavioral(self, data):

        if data is None:
            return None

        exact = self.safe_number(
            data.get("exact_match_percentage")
        )

        jaccard = self.safe_number(
            data.get("token_jaccard_similarity")
        )

        sequence = self.safe_number(
            data.get("sequence_similarity")
        )

        if exact is None or jaccard is None or sequence is None:
            return None

        score = 0.0

        score += (100 - exact) * 0.40
        score += (1 - jaccard) * 100 * 0.30
        score += (1 - sequence) * 100 * 0.30

        return self.clamp(score)

    def score_triggers(self, data):

        if data is None:
            return None

        signals = self.safe_number(
            data.get("trigger_signals_detected")
        )

        canaries = self.safe_number(
            data.get("new_canary_signals")
        )

        unusual = self.safe_number(
            data.get("unusual_response_signals")
        )

        mean_risk = self.safe_number(
            data.get("mean_indicative_risk_score")
        )

        if None in (signals, canaries, unusual, mean_risk):
            return None

        score = 0.0

        score += min(30, signals * 10)
        score += min(30, canaries * 15)
        score += min(20, unusual * 5)
        score += min(20, mean_risk * 0.20)

        return self.clamp(score)

    def calculate(self, evidence):

        scores = {
            "integrity": self.score_integrity(
                evidence.get("integrity")
            ),

            "static": self.score_static(
                evidence.get("static")
            ),

            "activation": self.score_activation(
                evidence.get("activation")
            ),

            "behavioral": self.score_behavioral(
                evidence.get("behavioral")
            ),

            "triggers": self.score_triggers(
                evidence.get("triggers")
            )
        }

        available = {
            key: value
            for key, value in scores.items()
            if value is not None
        }

        if not available:
            return {
                "overall_score": None,
                "component_scores": scores,
                "coverage_percentage": 0.0
            }

        available_weight = sum(
            self.WEIGHTS[key]
            for key in available
        )

        overall = sum(
            value * self.WEIGHTS[key]
            for key, value in available.items()
        ) / available_weight

        coverage = (
            available_weight /
            sum(self.WEIGHTS.values())
        ) * 100

        return {
            "overall_score": round(overall, 2),
            "component_scores": {
                key: round(value, 2) if value is not None else None
                for key, value in scores.items()
            },
            "coverage_percentage": round(coverage, 2)
        }