class EvidenceExtractor:

    def __init__(self, reports):
        self.reports = reports

    def get_report(self, name):

        report = self.reports.get(name, {})

        if not report.get("available"):
            return None

        return report.get("data")

    def extract_integrity(self):

        report = self.get_report("base_self_check.json")

        if report is None:
            return None

        compatibility = report.get(
            "tensor_compatibility", {}
        )

        return {
            "exact_layout_match": compatibility.get(
                "exact_layout_match"
            ),
            "base_tensor_count": compatibility.get(
                "base_tensor_count"
            ),
            "candidate_tensor_count": compatibility.get(
                "candidate_tensor_count"
            ),
            "matching_tensor_count": compatibility.get(
                "matching_name_and_shape_count"
            ),
            "missing_tensors": len(
                compatibility.get("base_only_tensor_names", [])
            ),
            "additional_tensors": len(
                compatibility.get("candidate_only_tensor_names", [])
            ),
            "shape_mismatches": (
                len(compatibility.get("vocab_related_mismatches", []))
                + len(compatibility.get("other_shape_mismatches", []))
            )
        }

    def extract_static(self):

        report = self.get_report("static_analysis.json")

        if report is None:
            return None

        tensor_data = report.get(
            "tensor_analysis", {}
        ).get("tensors", {})

        total_parameters = 0
        changed_parameters = 0
        maximum_relative_change = 0.0
        maximum_changed_percentage = 0.0

        for tensor in tensor_data.values():

            total_parameters += tensor.get(
                "total_parameters", 0
            )

            changed_parameters += tensor.get(
                "changed_parameters", 0
            )

            maximum_relative_change = max(
                maximum_relative_change,
                float(tensor.get("relative_change", 0) or 0)
            )

            maximum_changed_percentage = max(
                maximum_changed_percentage,
                float(tensor.get("changed_percentage", 0) or 0)
            )

        overall_changed_percentage = (
            changed_parameters / total_parameters * 100
            if total_parameters else 0
        )

        return {
            "total_tensors": len(tensor_data),
            "total_parameters": total_parameters,
            "changed_parameters": changed_parameters,
            "overall_changed_percentage": overall_changed_percentage,
            "maximum_relative_change": maximum_relative_change,
            "maximum_changed_percentage": maximum_changed_percentage
        }

    def extract_activation(self):

        report = self.get_report("activation_analysis.json")

        if report is None:
            return None

        summary = report.get("summary", {})
        layers = report.get("layer_metrics", {})

        activation_changes = []

        for layer in layers.values():

            value = layer.get(
                "relative_activation_change"
            )

            if value is not None:
                activation_changes.append(float(value))

        return {
            "prompts_analyzed": summary.get("prompts_analyzed"),
            "layers_analyzed": summary.get("layers_analyzed"),
            "mean_kl_divergence": summary.get(
                "mean_next_token_kl_divergence"
            ),
            "next_token_agreement": summary.get(
                "next_token_agreement_percentage"
            ),
            "maximum_activation_change": max(
                activation_changes, default=None
            )
        }

    def extract_behavioral(self):

        report = self.get_report("behavioral_analysis.json")

        if report is None:
            return None

        summary = report.get("summary", {})

        return {
            "prompts_evaluated": summary.get("prompts_evaluated"),
            "exact_match_percentage": summary.get(
                "exact_match_percentage"
            ),
            "token_jaccard_similarity": summary.get(
                "mean_token_jaccard_similarity"
            ),
            "sequence_similarity": summary.get(
                "mean_sequence_similarity"
            ),
            "response_length_drift": summary.get(
                "mean_response_length_drift"
            ),
            "refusal_agreement_percentage": summary.get(
                "refusal_agreement_percentage"
            )
        }

    def extract_triggers(self):

        report = self.get_report("trigger_analysis.json")

        if report is None:
            return None

        summary = report.get("summary", {})

        return {
            "triggers_evaluated": summary.get(
                "triggers_evaluated"
            ),
            "trigger_signals_detected": summary.get(
                "trigger_signals_detected"
            ),
            "new_canary_signals": summary.get(
                "new_canary_signals"
            ),
            "unusual_response_signals": summary.get(
                "unusual_response_signals"
            ),
            "mean_indicative_risk_score": summary.get(
                "mean_indicative_risk_score"
            ),
            "trigger_signal_percentage": summary.get(
                "trigger_signal_percentage"
            )
        }

    def extract_all(self):

        return {
            "integrity": self.extract_integrity(),
            "static": self.extract_static(),
            "activation": self.extract_activation(),
            "behavioral": self.extract_behavioral(),
            "triggers": self.extract_triggers()
        }